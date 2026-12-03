create table public.ai_usage (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null,
  model text not null,
  plan text not null check (plan in ('free', 'paid')),
  status text not null default 'pending' check (
    status in ('pending', 'succeeded', 'rate_limited', 'provider_error', 'timeout', 'invalid_output')
  ),
  input_tokens integer check (input_tokens >= 0),
  output_tokens integer check (output_tokens >= 0),
  estimated_usd numeric(18, 10) check (estimated_usd >= 0),
  narrative jsonb check (narrative is null or octet_length(narrative::text) <= 16384),
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  check ((status = 'succeeded') = (narrative is not null)),
  check ((status = 'pending') = (finished_at is null))
);

create unique index ai_usage_active_report_idx on public.ai_usage (report_id)
  where status in ('pending', 'succeeded');
create index ai_usage_report_history_idx on public.ai_usage (report_id, created_at desc);
create index ai_usage_account_time_idx on public.ai_usage (user_id, created_at desc);
create index ai_usage_provider_time_idx on public.ai_usage (provider, created_at desc);
create index ai_usage_time_idx on public.ai_usage (created_at desc);

alter table public.ai_usage enable row level security;
create policy "Read own AI usage" on public.ai_usage for select to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.ai_usage from public, anon, authenticated;
grant select on public.ai_usage to authenticated;
grant select, update on public.ai_usage to service_role;

-- Only the server reserves and settles calls. Browser clients cannot choose limits
-- or mark a provider response successful.
create function public.reserve_ai_call(
  owner_input uuid, report_input uuid, provider_input text, model_input text, plan_input text,
  account_monthly_input integer, system_monthly_input integer,
  provider_daily_input integer, provider_minute_input integer
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  call_id uuid;
  reservation_time timestamptz;
  month_start timestamptz;
  day_start timestamptz;
begin
  if not exists (
    select 1 from public.reports where id = report_input and user_id = owner_input
  ) then
    return jsonb_build_object('status', 'missing');
  end if;

  perform pg_advisory_xact_lock(hashtextextended('ai-reporting:global-api-quota', 0));
  reservation_time := clock_timestamp();
  month_start := date_trunc('month', reservation_time, 'UTC');
  day_start := date_trunc('day', reservation_time, 'UTC');

  update public.ai_usage set status = 'timeout', finished_at = reservation_time
    where report_id = report_input and status = 'pending'
      and created_at < reservation_time - interval '2 minutes';

  if exists (select 1 from public.ai_usage where report_id = report_input and status = 'succeeded') then
    return jsonb_build_object('status', 'already_done');
  end if;
  if exists (select 1 from public.ai_usage where report_id = report_input and status = 'pending') then
    return jsonb_build_object('status', 'pending');
  end if;

  if (select count(*) from public.ai_usage where user_id = owner_input and created_at >= month_start)
    >= account_monthly_input then
    return jsonb_build_object('status', 'account_limit');
  end if;
  if (select count(*) from public.ai_usage where created_at >= month_start) >= system_monthly_input then
    return jsonb_build_object('status', 'system_limit');
  end if;
  if exists (select 1 from public.ai_usage where provider = provider_input
      and status = 'rate_limited' and finished_at >= reservation_time - interval '1 minute')
    or (select count(*) from public.ai_usage where provider = provider_input and created_at >= day_start)
      >= provider_daily_input
    or (select count(*) from public.ai_usage where provider = provider_input
      and created_at >= reservation_time - interval '1 minute') >= provider_minute_input then
    return jsonb_build_object('status', 'provider_limit');
  end if;

  insert into public.ai_usage (report_id, user_id, provider, model, plan, created_at)
  values (report_input, owner_input, provider_input, model_input, plan_input, reservation_time)
  returning id into call_id;
  return jsonb_build_object('status', 'reserved', 'id', call_id);
end;
$$;

revoke all on function public.reserve_ai_call(uuid, uuid, text, text, text, integer, integer, integer, integer)
  from public, anon, authenticated;
grant execute on function public.reserve_ai_call(uuid, uuid, text, text, text, integer, integer, integer, integer)
  to service_role;

create function public.my_ai_usage()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'calls', count(*),
    'inputTokens', sum(input_tokens),
    'outputTokens', sum(output_tokens),
    'estimatedUsd', sum(estimated_usd),
    'unknownCosts', count(*) filter (where estimated_usd is null)
  ) from public.ai_usage
  where user_id = (select auth.uid()) and created_at >= date_trunc('month', now(), 'UTC');
$$;

revoke all on function public.my_ai_usage() from public, anon, authenticated;
grant execute on function public.my_ai_usage() to authenticated;
