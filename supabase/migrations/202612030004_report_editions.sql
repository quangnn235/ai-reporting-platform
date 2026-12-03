begin;

alter table public.reports add constraint reports_id_owner_unique unique (id, user_id);

create table public.report_editions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  report_id uuid not null,
  settings jsonb not null check (
    jsonb_typeof(settings) = 'object' and octet_length(settings::text) <= 16000
  ),
  revision integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (report_id, user_id) references public.reports (id, user_id) on delete cascade
);

create index report_editions_owner_updated_idx on public.report_editions (user_id, updated_at desc);
create index report_editions_source_idx on public.report_editions (report_id, user_id);
alter table public.report_editions enable row level security;

create policy "Read own editions" on public.report_editions for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Create own editions" on public.report_editions for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Update own editions" on public.report_editions for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Delete own editions" on public.report_editions for delete to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.report_editions from public, anon, authenticated;
grant select, delete on public.report_editions to authenticated;
grant insert (report_id, settings), update (settings) on public.report_editions to authenticated;

create function public.check_report_edition()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform pg_advisory_xact_lock(hashtextextended('report-editions:' || new.user_id::text, 0));
    if (select count(*) from public.report_editions where user_id = new.user_id) >= 40 then
      raise exception using message = 'report_edition_limit';
    end if;
  else
    new.revision := old.revision + 1;
    new.updated_at := clock_timestamp();
  end if;
  return new;
end;
$$;

revoke all on function public.check_report_edition() from public, anon, authenticated;
create trigger check_report_edition before insert or update on public.report_editions
  for each row execute function public.check_report_edition();

commit;
