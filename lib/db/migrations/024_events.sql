-- 024 · Events the admin posts from the console (NEW TABLE — nothing else changes)
--
-- The admin's "New event" form looked like it saved but never did: it
-- showed "Draft saved" after a pause and stored nothing, because every
-- event on the site came from the list in data/events.ts. This is the
-- table the form now saves into. The three seeded webinars stay in
-- data/events.ts; the website shows both.
--
-- The pubmat is kept in `cover` as a data URL (a JPEG the browser shrinks
-- to 1600 px first, so well under a megabyte) and served by
-- /api/events/<slug>/cover. `has_cover` lets the lists know there is one
-- without loading it.
--
-- Only the website's server reads and writes this table, with the service
-- key. Row level security is on and there are no policies, so the public
-- (anon) key can't read or change it.
--
-- Safe to run twice: every statement checks first.

begin;

create table if not exists public.events (
  slug             text primary key,
  title            text not null check (length(title) between 1 and 140),
  tagline          text not null default '',
  description      text not null default '',
  starts_at        timestamptz not null,
  duration_minutes integer not null default 60 check (duration_minutes between 15 and 600),
  location         text not null default 'Online · Zoom',
  capacity         integer check (capacity is null or capacity > 0),
  host             text not null default 'Coach Tina Sioson',
  cover            text,
  has_cover        boolean generated always as (cover is not null) stored,
  created_by       text not null default '',
  created_at       timestamptz not null default now()
);

create index if not exists events_starts_at_idx on public.events (starts_at);

alter table public.events enable row level security;

comment on table public.events is
  'Webinars posted by the admin from the console (the seeded ones live in data/events.ts). Registrations point here by slug through event_registrations.event_slug.';

commit;

-- To check afterwards:
--   select slug, title, starts_at at time zone 'Asia/Manila' as manila_time, has_cover from public.events;
