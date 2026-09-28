-- 023 · Booking times back on Manila's clock (DATA ONLY — no schema change)
--
-- Until 29 September 2026 the server built each booking's time on its own
-- clock. It runs on Vercel, in UTC, so a request for 8:30 AM was saved as
-- 8:30 UTC — 4:30 PM in Manila, which is what the admin's calendar showed —
-- and bookings approved for 10:30 AM showed at 6:30 PM, after closing. The
-- code now builds every booking in Manila time (lib/time/manila.ts). This
-- moves the bookings saved the old way back to the times the customers
-- picked.
--
-- The times picked are on record: each customer's "request received"
-- notice names the time they chose, and each approval notice the time it
-- was approved for. Every row is named by its id and by the wrong time it
-- holds now, so running this twice changes nothing the second time.
--
-- Run it once the fixed site is live. The new code reads these rows as
-- Manila time, so until this runs they show 8 hours late.

begin;

update public.bookings set scheduled_at = '2026-08-06 08:30:00+08'  -- trisha quinn j. balbuena · 8:30 AM (showed 4:30 PM)
 where id = 'b099230c-7d2c-493e-8b65-afa4d78d47c4' and scheduled_at = '2026-08-06 08:30:00+00';
update public.bookings set scheduled_at = '2026-09-20 10:30:00+08'  -- Trisha Balbuena · approved for 10:30 AM (showed 6:30 PM)
 where id = 'ba9d4363-c34e-41b7-aacc-ec5d4d6804a7' and scheduled_at = '2026-09-20 10:30:00+00';
update public.bookings set scheduled_at = '2026-09-21 10:30:00+08'  -- Marcia Reyes · approved for 10:30 AM (showed 6:30 PM)
 where id = '97101e4b-a494-42f6-9a23-3d7d4ef1aaf5' and scheduled_at = '2026-09-21 10:30:00+00';
update public.bookings set scheduled_at = '2026-09-24 08:30:00+08'  -- Tina Sioson · approved for 8:30 AM (showed 4:30 PM)
 where id = 'b2d4bd02-a017-41c7-9d98-b1e8496997c1' and scheduled_at = '2026-09-24 08:30:00+00';
update public.bookings set scheduled_at = '2026-09-29 08:30:00+08'  -- ewsaewf · test request (021 deletes it)
 where id = 'ea64a641-af7e-455b-97ad-dc1d2dc55aee' and scheduled_at = '2026-09-29 08:30:00+00';
update public.bookings set scheduled_at = '2026-10-05 08:30:00+08'  -- Trisha Balbuena · pending, 8:30 AM first choice (showed 4:30 PM)
 where id = '1716881a-0836-4a2a-9675-6f7ad3055372' and scheduled_at = '2026-10-05 08:30:00+00';
update public.bookings set scheduled_at = '2026-10-12 08:30:00+08'  -- Clareia Say · pending, 8:30 AM first choice (showed 4:30 PM)
 where id = '65cfd117-bb31-4f41-a7c9-eec73f4f8243' and scheduled_at = '2026-10-12 08:30:00+00';

-- Time with a booking request on it can't be blocked any more (the team's
-- rule, 29 September 2026). The demo calendar blocked 1:30 PM on
-- 12 October — one of the times Clareia Say offered — before that rule
-- existed, so the block comes off and all three of her times are open.
delete from public.schedule_blocks
 where id = 'blk-demo-20261012-1330';

commit;

-- To check afterwards — every booking on Manila's clock, 8:00 AM–4:30 PM:
--   select name, status,
--          to_char(scheduled_at at time zone 'Asia/Manila', 'Mon DD, HH12:MI AM') as manila_time
--     from public.bookings order by scheduled_at;
