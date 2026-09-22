-- 018 · Example availability for the public booking calendar (DEMO DATA)
--
-- Run in the Supabase SQL editor to show what the calendar looks like once
-- it fills up:
--
--   * three upcoming weekdays faded out entirely (nothing left to book)
--   * five more with some of their times faded (partly booked)
--
-- The dates are counted from the day you run it — the 2nd, 3rd, 5th …
-- weekday after today — so the examples are always in the next few weeks,
-- never in the past. Run it again later and it moves them forward.
--
-- They are ordinary schedule blocks, so they show up in the admin
-- console's "Block off time" list as "Fully booked" and can be removed
-- there one by one. To remove all of them at once:
--
--   delete from public.schedule_blocks where id like 'blk-demo-%';
--
-- Blocks rather than fake bookings, on purpose: a block is a date and an
-- "HH:MM" string, so it lands on the same slot whatever timezone the
-- server runs in, and it never puts an invented customer into the
-- bookings list or anyone's dashboard. To the customer the two look the
-- same — a faded time is a taken time either way.

delete from public.schedule_blocks where id like 'blk-demo-%';

with weekdays as (
  select d::date as day, row_number() over (order by d) as n
  from generate_series(current_date + 1, current_date + 70, interval '1 day') as d
  where extract(isodow from d) < 6
),
plan (n, slot) as (
  values
    -- partly booked: five times gone
    (2,  '08:00'), (2,  '09:30'), (2,  '10:00'), (2,  '13:30'), (2,  '15:00'),
    -- booked out: the whole day fades on the month grid
    (3,  null),
    -- partly booked: most of the morning and some of the afternoon gone
    (5,  '08:00'), (5,  '08:30'), (5,  '09:00'), (5,  '11:00'),
    (5,  '11:30'), (5,  '14:00'), (5,  '14:30'), (5,  '16:30'),
    -- booked out
    (7,  null),
    -- partly booked: three scattered times gone
    (9,  '10:30'), (9,  '13:00'), (9,  '16:00'),
    -- booked out
    (11, null),
    -- nearly full: only 9:00 AM, 1:30 PM and 3:30 PM still open
    (12, '08:00'), (12, '08:30'), (12, '09:30'), (12, '10:00'), (12, '10:30'),
    (12, '11:00'), (12, '11:30'), (12, '13:00'), (12, '14:00'), (12, '14:30'),
    (12, '15:00'), (12, '16:00'), (12, '16:30'),
    -- partly booked: the afternoon gone
    (14, '13:00'), (14, '13:30'), (14, '14:00'), (14, '14:30'),
    (14, '15:00'), (14, '15:30'), (14, '16:00'), (14, '16:30')
)
insert into public.schedule_blocks (id, date, time, reason, created_by)
select
  'blk-demo-' || to_char(w.day, 'YYYYMMDD') || '-' || coalesce(replace(p.slot, ':', ''), 'day'),
  w.day,
  p.slot,
  'Fully booked',
  'demo-seed'
from plan p
join weekdays w using (n)
on conflict (id) do nothing;
