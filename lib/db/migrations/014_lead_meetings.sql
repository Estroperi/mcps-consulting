-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║  Migration 014 — the meeting plan                                    ║
-- ║                                                                      ║
-- ║  A contract says how many sessions an engagement buys. Until now the ║
-- ║  system had nowhere to put that, so "how far along is this project"  ║
-- ║  had no answer other than someone's memory.                          ║
-- ║                                                                      ║
-- ║  Two numbers, kept deliberately apart:                               ║
-- ║                                                                      ║
-- ║    • project_leads.contracted_meetings — what was agreed. Fixed at   ║
-- ║      the contract, and the denominator progress is measured against. ║
-- ║    • rows in lead_meetings — what is actually scheduled. Can exceed  ║
-- ║      the contracted count, because a no-show has to be made up with  ║
-- ║      a replacement session before the engagement is delivered.       ║
-- ║                                                                      ║
-- ║  Folding those into one number would mean adding a replacement       ║
-- ║  quietly moved the goalposts: 10 contracted, 2 missed, 12 scheduled  ║
-- ║  would read as 12 owed. The client agreed to 10 and is owed 10.      ║
-- ║                                                                      ║
-- ║  Run AFTER 013. Idempotent — safe to re-run.                         ║
-- ╚══════════════════════════════════════════════════════════════════════╝

-- ─── 1. What the contract bought ───────────────────────────────────────
-- Zero means "not established yet" — a lead created before the meeting
-- plan existed, or one whose contract didn't state a number. The UI asks
-- rather than assuming, because a wrong denominator makes every
-- percentage on the page a lie.
alter table public.project_leads
  add column if not exists contracted_meetings int not null default 0
  check (contracted_meetings >= 0 and contracted_meetings <= 200);

-- ─── 2. The meetings themselves ────────────────────────────────────────
create table if not exists public.lead_meetings (
  id       text primary key,
  lead_id  text not null references public.project_leads on delete cascade,

  /** Position in the plan. 1 is the first meeting. */
  seq      int not null check (seq > 0),
  title    text not null default '',

  /** Null until someone picks a slot. */
  scheduled_at timestamptz,

  /** Null until the meeting has happened and been marked. */
  attendance text check (attendance in ('present', 'no_show')),
  /** Stamped when attendance is recorded. Its presence is what locks
      the row — see the trigger below. */
  attendance_marked_at timestamptz,
  attendance_marked_by text,

  /** Set when this session exists to make up for a missed one. */
  replaces_meeting_id text references public.lead_meetings on delete set null,

  /** Minutes and the optional AI pass over them. Filled in from the
      meeting detail page; kept here so a meeting is one row. */
  minutes      text,
  ai_summary   text,
  /** Once the minutes have been shared they stop being editable. */
  minutes_locked boolean not null default false,

  created_at timestamptz not null default now()
);

create index if not exists lead_meetings_lead_idx
  on public.lead_meetings (lead_id, seq);
create index if not exists lead_meetings_scheduled_idx
  on public.lead_meetings (scheduled_at)
  where scheduled_at is not null;

-- One row per position per lead. Stops a double-submit from creating two
-- "3rd meeting"s, which would quietly inflate the plan.
create unique index if not exists lead_meetings_lead_seq_idx
  on public.lead_meetings (lead_id, seq);

-- ─── 3. Attendance is written once ─────────────────────────────────────
-- Enforced in the database, not just the UI. Attendance is the basis of
-- the progress figure and of whether a client is owed a replacement
-- session; a value that can be quietly revised afterwards is not a
-- record of what happened. Clearing it back to null is refused too —
-- that would be the obvious way around the rule.
create or replace function public.lock_marked_attendance()
returns trigger language plpgsql as $$
begin
  if OLD.attendance_marked_at is not null
     and NEW.attendance is distinct from OLD.attendance then
    raise exception
      'attendance for meeting % was already recorded as % and cannot be changed',
      OLD.id, OLD.attendance
      using errcode = '23514';
  end if;
  return NEW;
end;
$$;

drop trigger if exists lead_meetings_lock_attendance on public.lead_meetings;
create trigger lead_meetings_lock_attendance
  before update on public.lead_meetings
  for each row execute procedure public.lock_marked_attendance();

-- ─── 4. RLS ────────────────────────────────────────────────────────────
alter table public.lead_meetings enable row level security;

drop policy if exists "meetings staff all" on public.lead_meetings;
create policy "meetings staff all" on public.lead_meetings for all
  using (public.is_staff() or public.is_finance())
  with check (public.is_staff() or public.is_finance());

-- The customer sees their own engagement's schedule and whether they
-- attended — it is their record too, and the dashboard shows it.
drop policy if exists "meetings owner read" on public.lead_meetings;
create policy "meetings owner read" on public.lead_meetings for select
  using (exists (
    select 1 from public.project_leads l
    where l.id = lead_meetings.lead_id
      and lower(l.customer_email) = lower(auth.jwt() ->> 'email')
  ));
