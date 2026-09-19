-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║  Migration 017 — a booking's preferred times                         ║
-- ║                                                                      ║
-- ║  A customer picks up to three times when they book. Only the first   ║
-- ║  was ever stored as a time: the other two rode along inside the      ║
-- ║  notes as a line of text, "Also OK: 9:00 AM, 10:30 AM.", where the   ║
-- ║  admin could read them but not act on them.                          ║
-- ║                                                                      ║
-- ║  This keeps all three, in the order picked, so the admin console can ║
-- ║  offer each one as a button and confirm whichever works. The first   ║
-- ║  is still the slot the booking holds in scheduled_at; the others     ║
-- ║  are not held, so another customer can take one in the meantime —   ║
-- ║  the console checks the slot is still free when it is picked.        ║
-- ║                                                                      ║
-- ║  Until this runs the app keeps working: bookings are saved with the  ║
-- ║  fallbacks in the notes, as before, and read back from there.        ║
-- ║                                                                      ║
-- ║  Run AFTER 016. Idempotent — safe to re-run.                         ║
-- ╚══════════════════════════════════════════════════════════════════════╝

alter table public.bookings
  add column if not exists preferred_times text[];

-- Each entry is "HH:MM", and there are at most three of them.
alter table public.bookings
  drop constraint if exists bookings_preferred_times_check;

alter table public.bookings
  add constraint bookings_preferred_times_check
  check (
    preferred_times is null
    or (
      cardinality(preferred_times) between 1 and 3
      and array_to_string(preferred_times, ',') ~ '^([0-2]?[0-9]:[0-5][0-9])(,[0-2]?[0-9]:[0-5][0-9]){0,2}$'
    )
  );
