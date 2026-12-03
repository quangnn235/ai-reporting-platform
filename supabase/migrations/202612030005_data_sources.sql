begin;

create table public.data_sources (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 100),
  source_type text not null check (source_type in ('csv','xlsx','json','rest')),
  connection_type text generated always as (case when source_type = 'rest' then 'https' else 'upload' end) stored,
  configuration jsonb not null default '{}' check (jsonb_typeof(configuration) = 'object' and octet_length(configuration::text) <= 12000),
  authentication text not null default 'none' check (authentication in ('none','api_key','bearer','basic')),
  status text not null default 'ready' check (status in ('ready','disconnected')),
  last_sync timestamptz,
  row_count integer check (row_count between 0 and 25000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id,user_id)
);

create index data_sources_owner_idx on public.data_sources(user_id, updated_at desc);

create table public.source_syncs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  source_id uuid not null,
  report_id uuid,
  fingerprint text,
  status text not null check (status in ('success','failed')),
  error_code text,
  created_at timestamptz not null default now(),
  foreign key (source_id,user_id) references public.data_sources(id,user_id) on delete cascade,
  foreign key (report_id,user_id) references public.reports(id,user_id) on delete cascade,
  check ((status = 'success' and report_id is not null and fingerprint ~ '^[a-f0-9]{64}$' and error_code is null)
    or (status = 'failed' and report_id is null and fingerprint is null and error_code is not null))
);

create index source_syncs_history_idx on public.source_syncs(source_id, created_at desc);
create unique index source_syncs_fingerprint_idx on public.source_syncs(source_id, fingerprint) where status = 'success';
alter table public.data_sources enable row level security;
alter table public.source_syncs enable row level security;
create policy "Owners manage sources" on public.data_sources for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Owners read syncs" on public.source_syncs for select to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.data_sources, public.source_syncs from public, anon, authenticated;
grant select, delete on public.data_sources to authenticated;
grant insert(name,source_type,configuration,authentication), update(name,configuration,authentication,status)
  on public.data_sources to authenticated;
grant select on public.source_syncs to authenticated;

create function public.check_data_source()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    perform pg_advisory_xact_lock(hashtextextended('sources:' || new.user_id::text, 0));
    if (select count(*) from public.data_sources where user_id = new.user_id) >= 30 then
      raise exception 'source_limit';
    end if;
  else
    new.updated_at := clock_timestamp();
  end if;
  return new;
end;
$$;

revoke all on function public.check_data_source() from public, anon, authenticated;
create trigger check_data_source before insert or update on public.data_sources
  for each row execute function public.check_data_source();

create function public.record_source_sync(
  source_input uuid, configuration_input jsonb, fingerprint_input text, profile_input jsonb, error_input text default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  source_row public.data_sources%rowtype;
  linked_report uuid;
begin
  if owner_id is null then raise exception 'not_authenticated'; end if;
  select * into source_row from public.data_sources
    where id = source_input and user_id = owner_id and status = 'ready' for update;
  if not found then raise exception 'source_unavailable'; end if;
  if source_row.configuration is distinct from configuration_input then raise exception 'source_changed'; end if;

  if error_input is not null then
    if error_input not in ('invalid_data','connection_failed','rate_limited','timeout','domain_required','report_limit')
      then raise exception 'invalid_error'; end if;
    insert into public.source_syncs(user_id, source_id, status, error_code)
      values (owner_id, source_input, 'failed', error_input);
    delete from public.source_syncs where id in (
      select id from public.source_syncs where source_id = source_input and status = 'failed'
      order by created_at desc, id desc offset 30
    );
    return null;
  end if;

  if fingerprint_input is null or fingerprint_input !~ '^[a-f0-9]{64}$' then raise exception 'invalid_fingerprint'; end if;
  select report_id into linked_report from public.source_syncs
    where source_id = source_input and fingerprint = fingerprint_input and status = 'success';
  if linked_report is null then
    linked_report := public.create_report(source_row.name, profile_input);
    insert into public.source_syncs(user_id, source_id, report_id, fingerprint, status)
      values (owner_id, source_input, linked_report, fingerprint_input, 'success');
  end if;
  update public.data_sources set last_sync = clock_timestamp(),
    row_count = (select (profile ->> 'rows')::integer from public.reports where id = linked_report)
    where id = source_input;
  return linked_report;
end;
$$;

revoke all on function public.record_source_sync(uuid,jsonb,text,jsonb,text) from public, anon, authenticated;
grant execute on function public.record_source_sync(uuid,jsonb,text,jsonb,text) to authenticated;
commit;
