-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║ 029 · Why a session didn't push through                              ║
-- ║                                                                      ║
-- ║ The client asked (9 October 2026) that a session marked as not       ║
-- ║ having pushed through carries a reason, picked from a list in the    ║
-- ║ Session Tracker ("Holiday or office closure", "Coach Tina            ║
-- ║ unavailable", … or "Others: <the admin's words>"), and that its      ║
-- ║ rescheduled date appears with it. The rescheduled session is the     ║
-- ║ replacement row that already exists (replaces_meeting_id); only the  ║
-- ║ reason is new.                                                       ║
-- ║                                                                      ║
-- ║ Safe to run more than once. Changes no existing value.               ║
-- ╚══════════════════════════════════════════════════════════════════════╝

alter table public.lead_meetings
  add column if not exists missed_reason text;

comment on column public.lead_meetings.missed_reason is
  'Why the session did not push through (attendance = no_show). Null for a held session.';

-- A reason belongs to a session that didn't push through, and only to one.
alter table public.lead_meetings
  drop constraint if exists lead_meetings_missed_reason_check;
alter table public.lead_meetings
  add constraint lead_meetings_missed_reason_check
  check (missed_reason is null or (attendance = 'no_show' and length(missed_reason) between 2 and 1000));

-- Supabase's API reads the new column straight away.
notify pgrst, 'reload schema';
