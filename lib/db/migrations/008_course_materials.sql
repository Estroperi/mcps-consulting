-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║  Migration 008 — Learning Hub material                                ║
-- ║                                                                       ║
-- ║  A course is a container; the material is what's inside it. Each      ║
-- ║  material carries its own title, description and attachment, and      ║
-- ║  the course carries the price the whole set is sold at.               ║
-- ║                                                                       ║
-- ║  Kept separate from project_lead_docs on purpose: those are private   ║
-- ║  files shared with one client, these are catalog content published    ║
-- ║  to every enrolled learner.                                           ║
-- ║                                                                       ║
-- ║  Run AFTER 007. Idempotent — safe to re-run.                          ║
-- ╚══════════════════════════════════════════════════════════════════════╝

create table if not exists public.course_materials (
  id          uuid primary key default uuid_generate_v4(),
  course_id   text not null references public.courses on delete cascade,
  title       text not null,
  /** Learner-facing blurb shown under the title in the catalog. */
  description text not null default '',
  kind        text not null default 'lesson'
              check (kind in ('lesson', 'video', 'worksheet', 'reading', 'assessment')),
  /** Position within the course. */
  sort_order  int  not null default 0,
  /** Attachment — base64 for the demo, Supabase Storage when files grow. */
  file_name   text,
  file_size   bigint,
  mime_type   text,
  file_data   text,
  /** Draft material is invisible to learners until published. */
  published   boolean not null default false,
  published_at timestamptz,
  created_by  text not null default 'Coach Tina Sioson',
  created_at  timestamptz not null default now()
);

create index if not exists course_materials_course_idx
  on public.course_materials (course_id, sort_order);
create index if not exists course_materials_published_idx
  on public.course_materials (published);

alter table public.course_materials enable row level security;

-- Published material is readable by anyone enrolled in its course; staff
-- see everything including drafts.
drop policy if exists "materials enrolled read" on public.course_materials;
create policy "materials enrolled read" on public.course_materials for select
  using (
    public.is_staff()
    or (
      published
      and exists (
        select 1 from public.enrollments e
        where e.course_id = course_materials.course_id
          and e.user_id = auth.uid()
      )
    )
  );

drop policy if exists "materials staff write" on public.course_materials;
create policy "materials staff write" on public.course_materials for all
  using (public.is_staff())
  with check (public.is_staff());
