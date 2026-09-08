-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║  Migration 016 — the course builder                                  ║
-- ║                                                                      ║
-- ║  Replaces the flat material list from 008 with the shape a lesson    ║
-- ║  actually has.                                                       ║
-- ║                                                                      ║
-- ║  A course holds lessons; a lesson holds sections; a section is one   ║
-- ║  block of teaching — a passage of text, a file, or a question. Three ║
-- ║  levels rather than one, because a lesson has an order to it: a      ║
-- ║  video sits in the middle with commentary above it and a question    ║
-- ║  below, and that arrangement is a sequence of rows. One "materials"  ║
-- ║  table could hold the pieces but not the order they are read in.     ║
-- ║                                                                      ║
-- ║  course_materials from 008 is left in place rather than dropped:     ║
-- ║  nothing has been authored into it, and a DROP in a migration that   ║
-- ║  runs against a database somebody has been using is a bad habit to   ║
-- ║  start. It simply stops being written to.                            ║
-- ║                                                                      ║
-- ║  Run AFTER 015. Idempotent — safe to re-run.                         ║
-- ╚══════════════════════════════════════════════════════════════════════╝

-- ─── 1. The course itself ──────────────────────────────────────────────
-- `published` already carries the draft/published distinction from the
-- base schema, and that boolean is the whole lifecycle: a draft belongs
-- to its author, a published course belongs to the people enrolled in it.
alter table public.courses
  add column if not exists cover_image text,
  add column if not exists published_at timestamptz,
  add column if not exists created_by text default 'Coach Tina Sioson';

-- ─── 2. Lessons — the pages of a course ────────────────────────────────
create table if not exists public.course_lessons (
  id         text primary key,
  course_id  text not null references public.courses on delete cascade,
  title      text not null default '',
  /** Which page this is. */
  sequence   int  not null default 1,
  created_at timestamptz not null default now()
);

create index if not exists course_lessons_course_idx
  on public.course_lessons (course_id, sequence);

-- One lesson per position per course, so a double-submit cannot produce
-- two "page 2"s and leave the order ambiguous.
create unique index if not exists course_lessons_sequence_idx
  on public.course_lessons (course_id, sequence);

-- ─── 3. Sections — the blocks inside a lesson ──────────────────────────
create table if not exists public.course_sections (
  id        text primary key,
  lesson_id text not null references public.course_lessons on delete cascade,
  title     text not null default '',
  type      text not null default 'description'
            check (type in ('description', 'file', 'multiplechoice')),

  /** Used by 'description'; the question prompt for 'multiplechoice'. */
  body      text,

  /** Used by 'file'. base64 for now, as everywhere else in this project. */
  file_name text,
  file_type text,
  file_size bigint,
  file_data text,

  sequence  int  not null default 1,
  created_at timestamptz not null default now()
);

create index if not exists course_sections_lesson_idx
  on public.course_sections (lesson_id, sequence);

create unique index if not exists course_sections_sequence_idx
  on public.course_sections (lesson_id, sequence);

-- ─── 4. Options — the choices under a question ─────────────────────────
-- A row each rather than a delimited column: "which one did they pick"
-- should be a join, not a string search, the moment answers get recorded.
create table if not exists public.section_options (
  id         text primary key,
  section_id text not null references public.course_sections on delete cascade,
  text       text not null default '',
  is_correct boolean not null default false,
  sequence   int not null default 1
);

create index if not exists section_options_section_idx
  on public.section_options (section_id, sequence);

-- ─── 5. RLS ────────────────────────────────────────────────────────────
alter table public.course_lessons  enable row level security;
alter table public.course_sections enable row level security;
alter table public.section_options enable row level security;

-- Staff author the catalog. Learners read a lesson only once they are
-- enrolled in the course it belongs to and that course is published —
-- a draft is not something anyone outside the console should be able to
-- read their way into.
drop policy if exists "lessons staff all" on public.course_lessons;
create policy "lessons staff all" on public.course_lessons for all
  using (public.is_staff()) with check (public.is_staff());

drop policy if exists "lessons enrolled read" on public.course_lessons;
create policy "lessons enrolled read" on public.course_lessons for select
  using (exists (
    select 1 from public.courses c
    join public.enrollments e on e.course_id = c.id
    where c.id = course_lessons.course_id
      and c.published
      and e.user_id = auth.uid()
  ));

drop policy if exists "sections staff all" on public.course_sections;
create policy "sections staff all" on public.course_sections for all
  using (public.is_staff()) with check (public.is_staff());

drop policy if exists "sections enrolled read" on public.course_sections;
create policy "sections enrolled read" on public.course_sections for select
  using (exists (
    select 1 from public.course_lessons l
    join public.courses c on c.id = l.course_id
    join public.enrollments e on e.course_id = c.id
    where l.id = course_sections.lesson_id
      and c.published
      and e.user_id = auth.uid()
  ));

drop policy if exists "options staff all" on public.section_options;
create policy "options staff all" on public.section_options for all
  using (public.is_staff()) with check (public.is_staff());

-- Options are readable with their section. `is_correct` travels with them,
-- which is fine while nothing is graded client-side; the day answers are
-- submitted for marking, this needs a view that withholds it.
drop policy if exists "options enrolled read" on public.section_options;
create policy "options enrolled read" on public.section_options for select
  using (exists (
    select 1 from public.course_sections s
    join public.course_lessons l on l.id = s.lesson_id
    join public.courses c on c.id = l.course_id
    join public.enrollments e on e.course_id = c.id
    where s.id = section_options.section_id
      and c.published
      and e.user_id = auth.uid()
  ));
