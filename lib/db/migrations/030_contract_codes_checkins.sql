-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║ 030 · Contract details, session codes and check-ins                  ║
-- ║                                                                      ║
-- ║ From the client's list of 10 October 2026:                           ║
-- ║  • A new project keeps what the contract says — the client's contact ║
-- ║    person and position, the company address, the proposal date, the ║
-- ║    investment and the terms of payment (the sample contract's        ║
-- ║    fields).                                                          ║
-- ║  • A session marked held gets a code; attendees type it to open the  ║
-- ║    course used that day, and typing it is their attendance.          ║
-- ║  • A no-show report can tick several reasons, so the reasons column  ║
-- ║    takes more than 029 allowed.                                      ║
-- ║                                                                      ║
-- ║ Safe to run more than once. Changes no existing value.               ║
-- ╚══════════════════════════════════════════════════════════════════════╝

-- ─── 1. The contract's details on the project ─────────────────────────
alter table public.project_leads
  add column if not exists contact_person    text,
  add column if not exists contact_position  text,
  add column if not exists company_address   text,
  add column if not exists proposal_date     date,
  add column if not exists investment_amount numeric(14, 2),
  add column if not exists payment_terms     text;

-- ─── 2. A held session's code, and the course it opens ────────────────
alter table public.lead_meetings
  add column if not exists access_code text,
  add column if not exists course_id   text;

-- One code per session of an engagement; codes don't repeat inside it.
create unique index if not exists lead_meetings_access_code_idx
  on public.lead_meetings (lead_id, access_code)
  where access_code is not null;

-- ─── 3. The no-show report's reasons (from 029), with room for several ─
alter table public.lead_meetings
  add column if not exists missed_reason text;
alter table public.lead_meetings
  drop constraint if exists lead_meetings_missed_reason_check;
alter table public.lead_meetings
  add constraint lead_meetings_missed_reason_check
  check (missed_reason is null or (attendance = 'no_show' and length(missed_reason) between 2 and 1000));

-- ─── 4. Who typed a session's code ────────────────────────────────────
create table if not exists public.session_checkins (
  id          text primary key,
  lead_id     text not null references public.project_leads on delete cascade,
  meeting_id  text not null references public.lead_meetings on delete cascade,
  -- The course the code opened; null when it opened all of the project's.
  course_id   text,
  user_id     uuid,
  email       text not null,
  created_at  timestamptz not null default now(),
  -- Typing the same session's code twice is one check-in.
  unique (meeting_id, email)
);

create index if not exists session_checkins_email_idx on public.session_checkins (email);
create index if not exists session_checkins_lead_idx  on public.session_checkins (lead_id);

-- Read and written by the server only; the browser's keys get nothing.
alter table public.session_checkins enable row level security;
revoke all on public.session_checkins from anon, authenticated;

-- Supabase's API sees the new columns and table straight away.
notify pgrst, 'reload schema';
