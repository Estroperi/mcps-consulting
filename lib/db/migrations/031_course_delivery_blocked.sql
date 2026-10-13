-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║ 031 · Asynchronous / synchronous courses, and blocked customers      ║
-- ║                                                                      ║
-- ║ From the team's paper of 13 October 2026:                            ║
-- ║  • A course is asynchronous (self-paced, open any time to the teams  ║
-- ║    it is shared with) or synchronous (used in a session, and opened  ║
-- ║    with the code the consultant gives out that day). Every course    ║
-- ║    there already is starts asynchronous.                             ║
-- ║  • The consultant can force-block a customer account and unblock it. ║
-- ║    A blocked profile reads 'blocked'; 027's check didn't allow it.   ║
-- ║                                                                      ║
-- ║ Safe to run more than once. Changes no existing value.               ║
-- ╚══════════════════════════════════════════════════════════════════════╝

-- ─── 1. How a course opens ────────────────────────────────────────────
alter table public.courses
  add column if not exists delivery text not null default 'async';

alter table public.courses
  drop constraint if exists courses_delivery_check;
alter table public.courses
  add constraint courses_delivery_check check (delivery in ('async', 'sync'));

comment on column public.courses.delivery is
  'async: self-paced, open any time to the teams it is shared with. sync: used in a session, opened with that session''s code.';

-- ─── 2. Blocked customer accounts ─────────────────────────────────────
alter table public.profiles
  drop constraint if exists profiles_status_check;
alter table public.profiles
  add constraint profiles_status_check
  check (status in ('active', 'deactivated', 'blocked', 'deleted'));

comment on column public.profiles.status is
  'active, deactivated (a staff account the consultant switched off), blocked (a customer account the consultant switched off) or deleted (the customer deleted it).';
