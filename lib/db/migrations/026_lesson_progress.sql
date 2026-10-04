-- 026 · Which lessons each learner has finished (ONE NEW COLUMN — nothing else changes)
--
-- From the client's review of 4 October 2026: the admin's Team Roster
-- shows how far each employee is through the project's courses. Progress
-- used to sit at 0% for everyone, because nothing let a learner mark a
-- lesson done. Now they tick lessons off on the course page; this column
-- keeps the titles they ticked, and `progress` (already there) holds the
-- percentage done.
--
-- Safe to run twice.

begin;

alter table public.enrollments
  add column if not exists completed_lessons text[] not null default '{}';

comment on column public.enrollments.completed_lessons is
  'Titles of the lessons this learner has marked done; progress is these as a percentage of the course.';

commit;
