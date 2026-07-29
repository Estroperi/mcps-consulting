-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║  Migration 007 — event registrations                                  ║
-- ║                                                                       ║
-- ║  This table was referenced by the app from the beginning but never    ║
-- ║  created in SQL — it only ever existed in the demo file store. Once   ║
-- ║  Supabase was connected, every page that counts event registrations   ║
-- ║  threw a server-side exception: /admin, /admin/analytics,             ║
-- ║  /admin/events and /dashboard.                                        ║
-- ║                                                                       ║
-- ║  Run AFTER 006. Idempotent — safe to re-run.                          ║
-- ╚══════════════════════════════════════════════════════════════════════╝

create table if not exists public.event_registrations (
  id           uuid primary key default uuid_generate_v4(),
  event_slug   text not null,
  name         text not null,
  email        text not null,
  organization text,
  notes        text,
  /** Marked by staff after the session runs. */
  attended     boolean not null default false,
  user_id      uuid references auth.users on delete set null,
  created_at   timestamptz not null default now(),
  /** One seat per email per event — the register endpoint upserts on this. */
  unique (event_slug, email)
);

create index if not exists event_registrations_slug_idx
  on public.event_registrations (event_slug);
create index if not exists event_registrations_email_idx
  on public.event_registrations (lower(email));
create index if not exists event_registrations_user_idx
  on public.event_registrations (user_id);

alter table public.event_registrations enable row level security;

-- Anyone may register for a public event, including signed-out visitors.
drop policy if exists "event registrations insert" on public.event_registrations;
create policy "event registrations insert" on public.event_registrations for insert
  with check (true);

-- Attendees see their own seat; staff and finance see the whole list.
drop policy if exists "event registrations read" on public.event_registrations;
create policy "event registrations read" on public.event_registrations for select
  using (
    auth.uid() = user_id
    or lower(email) = lower(auth.jwt() ->> 'email')
    or public.is_staff()
    or public.is_finance()
  );

drop policy if exists "event registrations staff write" on public.event_registrations;
create policy "event registrations staff write" on public.event_registrations for update
  using (public.is_staff())
  with check (public.is_staff());
