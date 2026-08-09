-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║  Migration 010 — blocked time                                        ║
-- ║                                                                      ║
-- ║  Approving and declining are answers to a customer's request. This   ║
-- ║  is the third thing the calendar needs: the team saying "I'm not     ║
-- ║  available" before anyone asks, so the slot is never offered.        ║
-- ║                                                                      ║
-- ║  Kept out of `bookings` deliberately. A block isn't a session that   ║
-- ║  someone requested and it has no attendee, no status and no          ║
-- ║  decision to make — folding it into bookings would mean every query  ║
-- ║  that counts sessions has to remember to exclude a fake one.         ║
-- ║                                                                      ║
-- ║  Run AFTER 009. Idempotent — safQe to re-run.                         ║
-- ╚══════════════════════════════════════════════════════════════════════╝

create table if not exists public.schedule_blocks (
  id          text primary key,
  /** Local calendar date, YYYY-MM-DD. Stored as date, not timestamptz:
      "the 14th is off" is a statement about a day in Manila, not an
      instant, and shouldn't shift with the reader's timezone. */
  date        date not null,
  /** "HH:MM" for a single slot; null closes the whole day. */
  time        text check (time is null or time ~ '^[0-9]{2}:[0-9]{2}$'),
  /** Internal note. Sent to anyone whose request has to be declined,
      so it's written to be client-readable. */
  reason      text,
  created_by  text not null,
  created_at  timestamptz not null default now()
);

create index if not exists schedule_blocks_date_idx
  on public.schedule_blocks (date);

-- One row per slot per day, and one whole-day row per day. Stops a
-- double-click from stacking duplicate blocks on the same time.
create unique index if not exists schedule_blocks_day_slot_idx
  on public.schedule_blocks (date, coalesce(time, 'ALL'));

alter table public.schedule_blocks enable row level security;

-- Anyone may read: the booking picker has to know what's unavailable,
-- and it runs for signed-out visitors too. `reason` is never returned
-- to customers by the API — see app/api/schedule/availability/route.ts.
drop policy if exists "schedule blocks public read" on public.schedule_blocks;
create policy "schedule blocks public read" on public.schedule_blocks for select
  using (true);

drop policy if exists "schedule blocks staff write" on public.schedule_blocks;
create policy "schedule blocks staff write" on public.schedule_blocks for all
  using (public.is_staff())
  with check (public.is_staff());
