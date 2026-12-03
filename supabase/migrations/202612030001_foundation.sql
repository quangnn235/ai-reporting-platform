create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 80)
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source_name text not null check (char_length(source_name) between 1 and 120),
  profile jsonb not null check (
    jsonb_typeof(profile) = 'object' and octet_length(profile::text) <= 32768
  ),
  created_at timestamptz not null default now()
);

create index reports_owner_created_idx on public.reports (user_id, created_at desc);

alter table public.profiles enable row level security;
alter table public.reports enable row level security;

create policy "Read own profile" on public.profiles for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Create own profile" on public.profiles for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Update own profile" on public.profiles for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Read own reports" on public.reports for select to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.profiles, public.reports from anon, authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select on public.reports to authenticated;

create function public.create_report(source_name_input text, profile_input jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  report_id uuid;
  row_count numeric;
  column_stats jsonb;
  column_name text;
  names text[] := '{}';
  missing_count numeric;
  unique_count numeric;
  numbers jsonb;
  minimum numeric;
  maximum numeric;
  average numeric;
begin
  if owner_id is null then
    raise exception 'Authentication required';
  end if;

  if octet_length(profile_input::text) > 32768
    or jsonb_typeof(profile_input -> 'rows') is distinct from 'number'
    or jsonb_typeof(profile_input -> 'columns') is distinct from 'array' then
    raise exception 'invalid_profile';
  end if;

  row_count := (profile_input ->> 'rows')::numeric;
  if row_count not between 1 and 25000 or row_count <> trunc(row_count)
    or jsonb_array_length(profile_input -> 'columns') not between 1 and 30 then
    raise exception 'invalid_profile';
  end if;

  for column_stats in select value from jsonb_array_elements(profile_input -> 'columns') loop
    if jsonb_typeof(column_stats -> 'name') is distinct from 'string'
      or jsonb_typeof(column_stats -> 'missing') is distinct from 'number'
      or jsonb_typeof(column_stats -> 'unique') is distinct from 'number' then
      raise exception 'invalid_profile';
    end if;

    column_name := column_stats ->> 'name';
    missing_count := (column_stats ->> 'missing')::numeric;
    unique_count := (column_stats ->> 'unique')::numeric;
    if char_length(btrim(column_name)) not between 1 and 100 or column_name = any(names)
      or missing_count <> trunc(missing_count) or missing_count not between 0 and row_count
      or unique_count <> trunc(unique_count) or unique_count not between 0 and row_count - missing_count
      or ((missing_count = row_count) <> (unique_count = 0)) then
      raise exception 'invalid_profile';
    end if;
    names := array_append(names, column_name);

    numbers := column_stats -> 'numeric';
    if jsonb_typeof(numbers) = 'object' then
      if jsonb_typeof(numbers -> 'min') is distinct from 'number'
        or jsonb_typeof(numbers -> 'max') is distinct from 'number'
        or jsonb_typeof(numbers -> 'mean') is distinct from 'number' then
        raise exception 'invalid_profile';
      end if;

      minimum := (numbers ->> 'min')::numeric;
      maximum := (numbers ->> 'max')::numeric;
      average := (numbers ->> 'mean')::numeric;
      if minimum > maximum or greatest(abs(minimum), abs(maximum), abs(average)) > 1.7976931348623157e308 then
        raise exception 'invalid_profile';
      end if;
    elsif jsonb_typeof(numbers) is distinct from 'null' then
      raise exception 'invalid_profile';
    end if;
  end loop;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(owner_id::text, 0));

  if (select count(*) from public.reports where user_id = owner_id
    and created_at >= pg_catalog.date_trunc('month', pg_catalog.now(), 'UTC')) >= 20 then
    raise exception using errcode = 'P0001', message = 'monthly_report_limit';
  end if;

  insert into public.reports (user_id, source_name, profile)
  values (owner_id, source_name_input, profile_input)
  returning id into report_id;
  return report_id;
end;
$$;
revoke all on function public.create_report(text, jsonb) from public, anon, authenticated;
grant execute on function public.create_report(text, jsonb) to authenticated;
