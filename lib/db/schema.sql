-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║  MCPS Consulting — Supabase Postgres schema                          ║
-- ║                                                                      ║
-- ║  Run this once in the Supabase SQL editor (Project → SQL → New).    ║
-- ║  Re-running is safe — every statement is idempotent.                ║
-- ╚══════════════════════════════════════════════════════════════════════╝

-- ─── Enable extensions ─────────────────────────────────────────────────
create extension if not exists "uuid-ossp";
create extension if not exists "pgcrypto";

-- ─── Enums ─────────────────────────────────────────────────────────────
do $$ begin
  create type session_type as enum ('discovery', 'coaching', 'consult', 'speaking');
exception when duplicate_object then null; end $$;

do $$ begin
  create type booking_status as enum ('pending', 'confirmed', 'cancelled', 'completed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type contact_reason as enum ('consult', 'training', 'speaking', 'media', 'other');
exception when duplicate_object then null; end $$;

do $$ begin
  create type course_tier as enum ('free', 'premium');
exception when duplicate_object then null; end $$;

-- ─── User profiles (extends auth.users) ───────────────────────────────
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text,
  organization text,
  role text default 'client' check (role in ('client', 'admin', 'employee')),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, new.raw_user_meta_data->>'full_name');
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ─── Newsletter subscribers ────────────────────────────────────────────
create table if not exists public.subscribers (
  id uuid primary key default uuid_generate_v4(),
  email text not null unique,
  source text default 'site',
  unsubscribed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists subscribers_email_idx on public.subscribers (email);

-- ─── Bookings (the schedule) ───────────────────────────────────────────
create table if not exists public.bookings (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users on delete set null,
  type session_type not null default 'discovery',
  scheduled_at timestamptz not null,
  duration_minutes int not null default 30,
  name text not null,
  email text not null,
  organization text,
  notes text,
  status booking_status not null default 'confirmed',
  created_at timestamptz not null default now(),
  unique (scheduled_at)
);

create index if not exists bookings_scheduled_at_idx on public.bookings (scheduled_at);
create index if not exists bookings_user_idx on public.bookings (user_id);

-- ─── Contact requests ──────────────────────────────────────────────────
create table if not exists public.contact_requests (
  id uuid primary key default uuid_generate_v4(),
  reason contact_reason not null default 'other',
  name text not null,
  email text not null,
  message text not null,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);

-- ─── Internal CRM ──────────────────────────────────────────────────────
create table if not exists public.leads (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  email text not null,
  organization text,
  status text default 'new' check (status in ('new', 'qualified', 'won', 'lost')),
  source text,
  notes text,
  owner_id uuid references auth.users,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.projects (
  id uuid primary key default uuid_generate_v4(),
  client_name text not null,
  title text not null,
  scope text,
  status text default 'discovery' check (status in ('discovery', 'design', 'delivery', 'embed', 'done')),
  start_date date,
  end_date date,
  owner_id uuid references auth.users,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.documents (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid references public.projects on delete cascade,
  storage_path text not null,
  filename text not null,
  kind text default 'other' check (kind in ('contract', 'proposal', 'deck', 'asset', 'other')),
  uploaded_by uuid references auth.users,
  created_at timestamptz not null default now()
);

-- ─── Learning Hub ──────────────────────────────────────────────────────
create table if not exists public.courses (
  id text primary key,             -- slug-style, mirrors data/courses.ts
  title text not null,
  tagline text,
  category text,
  tier course_tier not null default 'free',
  level text,
  duration text,
  lessons int not null default 0,
  rating numeric(2,1) default 0,
  ratings_count int default 0,
  enrolled int default 0,
  price int,                       -- in PHP cents (or null for free)
  cover_gradient text,
  instructor text,
  highlights jsonb default '[]'::jsonb,
  published boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.enrollments (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users on delete cascade,
  course_id text not null references public.courses on delete cascade,
  progress int not null default 0 check (progress between 0 and 100),
  enrolled_at timestamptz not null default now(),
  unique (user_id, course_id)
);

-- ─── Newsletter posts ──────────────────────────────────────────────────
create table if not exists public.posts (
  slug text primary key,
  title text not null,
  excerpt text,
  body text,
  category text,
  read_minutes int default 5,
  author text,
  tags jsonb default '[]'::jsonb,
  featured boolean default false,
  published_at timestamptz default now()
);

-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║  Row Level Security                                                  ║
-- ║  Tighten access — clients only see their own bookings/enrollments,  ║
-- ║  staff see everything.                                              ║
-- ╚══════════════════════════════════════════════════════════════════════╝

alter table public.profiles enable row level security;
alter table public.subscribers enable row level security;
alter table public.bookings enable row level security;
alter table public.contact_requests enable row level security;
alter table public.leads enable row level security;
alter table public.projects enable row level security;
alter table public.documents enable row level security;
alter table public.enrollments enable row level security;
alter table public.posts enable row level security;
alter table public.courses enable row level security;

-- Helper: is the current user staff?
create or replace function public.is_staff()
returns boolean language sql stable security definer as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin', 'employee')
  );
$$;

-- Profiles: owner + staff
drop policy if exists "profiles self read" on public.profiles;
create policy "profiles self read" on public.profiles for select
  using (auth.uid() = id or public.is_staff());

drop policy if exists "profiles self update" on public.profiles;
create policy "profiles self update" on public.profiles for update
  using (auth.uid() = id);

-- Subscribers: anyone can insert, only staff can read
drop policy if exists "subscribers insert" on public.subscribers;
create policy "subscribers insert" on public.subscribers for insert
  with check (true);

drop policy if exists "subscribers staff read" on public.subscribers;
create policy "subscribers staff read" on public.subscribers for select
  using (public.is_staff());

-- Bookings: anyone can insert, owner + staff can read
drop policy if exists "bookings insert" on public.bookings;
create policy "bookings insert" on public.bookings for insert
  with check (true);

drop policy if exists "bookings owner read" on public.bookings;
create policy "bookings owner read" on public.bookings for select
  using (auth.uid() = user_id or public.is_staff());

-- Contact requests: anyone insert, staff read
drop policy if exists "contact insert" on public.contact_requests;
create policy "contact insert" on public.contact_requests for insert
  with check (true);

drop policy if exists "contact staff read" on public.contact_requests;
create policy "contact staff read" on public.contact_requests for select
  using (public.is_staff());

-- Internal CRM: staff only
drop policy if exists "leads staff" on public.leads;
create policy "leads staff" on public.leads for all using (public.is_staff());

drop policy if exists "projects staff" on public.projects;
create policy "projects staff" on public.projects for all using (public.is_staff());

drop policy if exists "documents staff" on public.documents;
create policy "documents staff" on public.documents for all using (public.is_staff());

-- Courses + posts: public read, staff write
drop policy if exists "courses public read" on public.courses;
create policy "courses public read" on public.courses for select using (published);

drop policy if exists "courses staff write" on public.courses;
create policy "courses staff write" on public.courses for all using (public.is_staff());

drop policy if exists "posts public read" on public.posts;
create policy "posts public read" on public.posts for select
  using (published_at is not null and published_at <= now());

drop policy if exists "posts staff write" on public.posts;
create policy "posts staff write" on public.posts for all using (public.is_staff());

-- Enrollments: owner manages own
drop policy if exists "enrollments self" on public.enrollments;
create policy "enrollments self" on public.enrollments for all
  using (auth.uid() = user_id or public.is_staff());

-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║  Slot availability helper                                            ║
-- ╚══════════════════════════════════════════════════════════════════════╝
create or replace function public.taken_slots_on(d date)
returns table (slot text) language sql stable as $$
  select to_char(scheduled_at at time zone 'Asia/Manila', 'HH24:MI') as slot
  from public.bookings
  where (scheduled_at at time zone 'Asia/Manila')::date = d
    and status in ('pending', 'confirmed');
$$;
