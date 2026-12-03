begin;

-- Profiles are provisioned by Auth. A display name can be set after signup.
alter table public.profiles alter column display_name drop not null;

create function public.provision_account_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id) values (new.id)
    on conflict (user_id) do nothing;
  return new;
end;
$$;

revoke all on function public.provision_account_profile()
  from public, anon, authenticated;

create trigger provision_account_profile
  after insert on auth.users
  for each row execute function public.provision_account_profile();

insert into public.profiles (user_id)
  select id from auth.users
  on conflict (user_id) do nothing;

drop policy "Create own profile" on public.profiles;
revoke insert, update on public.profiles from authenticated;
grant update (display_name) on public.profiles to authenticated;

commit;
