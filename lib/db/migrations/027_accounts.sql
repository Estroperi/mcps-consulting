-- 027 · Accounts: what registration asks, the profile, deactivating staff,
--       and a customer deleting their own account
--
-- From the client's "major changes" list of 7 October 2026:
--
--   * Registration asks for first and last name, email, country/region,
--     company (optional), and the password twice. The names, country and
--     company are kept on the profile.
--   * The admin's Manage User Accounts lists customers and staff apart. It
--     needs the email on the profile, because a deleted account's email
--     is gone from auth.users (see below) and the archive still shows it.
--   * The admin can deactivate a staff account: status 'deactivated'.
--   * A customer can delete their own account: status 'deleted', with the
--     time, so it moves to the admin's "Deleted accounts" list and rings
--     the bell. The sign-in itself is soft-deleted in Supabase Auth, which
--     frees the email address and keeps every booking, invoice and payment
--     the account made.
--
-- It also closes a hole: the "profiles self update" policy let any
-- signed-in customer change their own row through the public API —
-- including `role`. Every write to profiles goes through the server now,
-- so the browser keeps read access only.
--
-- Safe to run twice. Nothing is deleted.

begin;

alter table public.profiles
  add column if not exists first_name text,
  add column if not exists last_name text,
  add column if not exists email text,
  add column if not exists country text,
  add column if not exists status text not null default 'active',
  add column if not exists deactivated_at timestamptz,
  add column if not exists deleted_at timestamptz;

do $$ begin
  alter table public.profiles
    add constraint profiles_status_check check (status in ('active', 'deactivated', 'deleted'));
exception when duplicate_object then null; end $$;

comment on column public.profiles.status is
  'active, deactivated (a staff account the admin switched off) or deleted (the customer deleted it).';
comment on column public.profiles.email is
  'The address the account registered with. Kept after deletion, when auth.users no longer has it.';

create index if not exists profiles_status_idx on public.profiles (status);

-- The accounts made before this: their email, and the names the sign-up
-- form already sent as metadata.
update public.profiles p
set email = lower(u.email)
from auth.users u
where u.id = p.id and p.email is null and u.email is not null;

update public.profiles p
set first_name   = coalesce(p.first_name,   nullif(u.raw_user_meta_data->>'first_name', '')),
    last_name    = coalesce(p.last_name,    nullif(u.raw_user_meta_data->>'last_name', '')),
    country      = coalesce(p.country,      nullif(u.raw_user_meta_data->>'country', '')),
    organization = coalesce(p.organization, nullif(u.raw_user_meta_data->>'organization', ''))
from auth.users u
where u.id = p.id
  and (p.first_name is null or p.last_name is null or p.country is null or p.organization is null);

-- New sign-ups: copy everything the registration form sends.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, first_name, last_name, email, country, organization)
  values (
    new.id,
    new.raw_user_meta_data->>'full_name',
    nullif(new.raw_user_meta_data->>'first_name', ''),
    nullif(new.raw_user_meta_data->>'last_name', ''),
    lower(new.email),
    nullif(new.raw_user_meta_data->>'country', ''),
    nullif(new.raw_user_meta_data->>'organization', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Read your own profile, as before; change it only through the server.
drop policy if exists "profiles self update" on public.profiles;
revoke insert, update, delete on public.profiles from anon, authenticated;

commit;
