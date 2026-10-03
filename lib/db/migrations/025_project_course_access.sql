-- 025 · Project rosters and connected courses (TWO NEW TABLES — nothing else changes)
--
-- From the client's review of 3 October 2026 ("major changes"): the
-- Learning Hub is no longer public. Each project keeps a roster of the
-- client's employees ("Enrolled employees" on the project page), and the
-- admin connects courses to projects from a course's page ("Grant access
-- to companies"). Anyone on an active project's roster, and the project's
-- customer, can open its connected courses in the Learning Hub.
--
-- Only the website's server reads and writes these tables, with the
-- service key. Row level security is on and there are no policies, so the
-- public (anon) key can't read or change them.
--
-- Deleting a project takes its roster and its course links with it;
-- deleting a course takes its links. Safe to run twice.

begin;

create table if not exists public.project_participants (
  id          text primary key,
  lead_id     text not null references public.project_leads on delete cascade,
  name        text not null check (length(name) between 1 and 120),
  email       text not null check (email = lower(email) and position('@' in email) > 1),
  added_by    text not null default '',
  created_at  timestamptz not null default now()
);

-- One row per person per project; looked up by email when someone signs in.
create unique index if not exists project_participants_lead_email_idx
  on public.project_participants (lead_id, email);
create index if not exists project_participants_email_idx
  on public.project_participants (email);

create table if not exists public.project_courses (
  lead_id     text not null references public.project_leads on delete cascade,
  course_id   text not null references public.courses on delete cascade,
  granted_by  text not null default '',
  created_at  timestamptz not null default now(),
  primary key (lead_id, course_id)
);

create index if not exists project_courses_course_idx
  on public.project_courses (course_id);

alter table public.project_participants enable row level security;
alter table public.project_courses enable row level security;

comment on table public.project_participants is
  'Client employees on a project''s roster. They can open the courses connected to the project while it is active.';
comment on table public.project_courses is
  'Courses connected to a project ("Grant access to companies" on the admin course page).';

commit;

-- To check afterwards:
--   select l.title, count(p.*) as participants
--     from public.project_leads l left join public.project_participants p on p.lead_id = l.id
--    group by l.title;
--   select lead_id, course_id from public.project_courses;
