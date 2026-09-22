-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║  MCPS Consulting — complete database setup                            ║
-- ║  Paste this ENTIRE file into Supabase → SQL Editor → Run.             ║
-- ║  Idempotent — safe to re-run.                                         ║
-- ╚══════════════════════════════════════════════════════════════════════╝



-- ═══════════════════════════════════════════════════════════════
-- SOURCE: lib/db/schema.sql
-- ═══════════════════════════════════════════════════════════════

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


-- ═══════════════════════════════════════════════════════════════
-- SOURCE: lib/db/migrations/002_admin_features.sql
-- ═══════════════════════════════════════════════════════════════

-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║  Migration 002 — admin features                                      ║
-- ║  Adds: rejected booking status, meeting links, notifications,        ║
-- ║         payments, customer-facing contracts/documents.               ║
-- ║                                                                      ║
-- ║  Run this AFTER schema.sql in the Supabase SQL editor. Idempotent.  ║
-- ╚══════════════════════════════════════════════════════════════════════╝

-- ─── 1. Booking workflow: rejected status + meeting link + reschedule ──
do $$ begin
  alter type booking_status add value if not exists 'rejected';
exception when others then null; end $$;

alter table public.bookings
  add column if not exists meeting_link text,
  add column if not exists meeting_provider text check (meeting_provider in ('zoom', 'meet', 'other')),
  add column if not exists rescheduled_from uuid references public.bookings(id) on delete set null,
  add column if not exists rejection_reason text;

create index if not exists bookings_status_idx on public.bookings (status);

-- ─── 2. Notifications (in-app, ready for email transport later) ────────
create table if not exists public.notifications (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users on delete cascade,
  -- For pre-account leads we only have an email address.
  email text,
  kind text not null check (kind in (
    'booking_confirmed',
    'booking_rejected',
    'booking_rescheduled',
    'booking_reminder',
    'session_link_ready',
    'contract_shared',
    'payment_due',
    'payment_received',
    'general'
  )),
  title text not null,
  body text,
  /** Optional deep link the user can click on. */
  href text,
  /** Whatever entity this is "about" (booking_id, contract_id, etc.) */
  ref_kind text,
  ref_id uuid,
  read_at timestamptz,
  delivered_email_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_idx
  on public.notifications (user_id, read_at);
create index if not exists notifications_email_idx
  on public.notifications (email, read_at);

alter table public.notifications enable row level security;

drop policy if exists "notifications self" on public.notifications;
create policy "notifications self" on public.notifications for select
  using (auth.uid() = user_id or public.is_staff());

drop policy if exists "notifications staff insert" on public.notifications;
create policy "notifications staff insert" on public.notifications for insert
  with check (public.is_staff());

drop policy if exists "notifications self mark-read" on public.notifications;
create policy "notifications self mark-read" on public.notifications for update
  using (auth.uid() = user_id);

-- ─── 3. Payments (down payments, balances, full payments) ──────────────
-- 'maya', 'verified' and 'rejected' belong to migration 003 by history,
-- but they are declared here at type-creation time on purpose. Postgres
-- forbids *using* a value added by ALTER TYPE ... ADD VALUE inside the
-- same transaction that added it, and 003 needs 'verified' immediately
-- for a partial index. Declaring them up front means a fresh database
-- gets the complete type in one statement; 003 still carries the ALTER
-- statements so databases created before this change catch up.
do $$ begin
  create type payment_method as enum ('gcash', 'paymaya', 'maya', 'bank_transfer', 'other');
exception when duplicate_object then null; end $$;

do $$ begin
  create type payment_status as enum
    ('pending', 'partial', 'completed', 'verified', 'rejected', 'refunded', 'failed');
exception when duplicate_object then null; end $$;

create table if not exists public.payments (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users on delete set null,
  /** Optional links — use whichever applies. */
  booking_id uuid references public.bookings on delete set null,
  project_id uuid references public.projects on delete set null,
  course_id  text   references public.courses  on delete set null,
  /** Money */
  amount_centavos bigint not null,           -- store in centavos to avoid float
  currency text not null default 'PHP',
  method payment_method not null default 'gcash',
  status payment_status not null default 'pending',
  /** External payment processor reference (PayMongo, Xendit, etc.) */
  external_ref text,
  receipt_url text,
  notes text,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists payments_user_idx on public.payments (user_id);
create index if not exists payments_booking_idx on public.payments (booking_id);
create index if not exists payments_project_idx on public.payments (project_id);

alter table public.payments enable row level security;

drop policy if exists "payments owner read" on public.payments;
create policy "payments owner read" on public.payments for select
  using (auth.uid() = user_id or public.is_staff());

drop policy if exists "payments staff write" on public.payments;
create policy "payments staff write" on public.payments for all
  using (public.is_staff());

-- ─── 4. Contracts shared with the customer ─────────────────────────────
create table if not exists public.contracts (
  id uuid primary key default uuid_generate_v4(),
  /** Who can see it */
  user_id uuid references auth.users on delete cascade,
  email text,
  /** Optional links */
  project_id uuid references public.projects on delete cascade,
  /** What it is */
  title text not null,
  kind text default 'contract' check (kind in ('contract', 'proposal', 'deck', 'asset', 'other')),
  storage_path text not null,
  /** Whether the customer has acknowledged/signed */
  signed_at timestamptz,
  /** Customer-visible note from the team */
  message text,
  created_by uuid references auth.users,
  created_at timestamptz not null default now()
);

create index if not exists contracts_user_idx on public.contracts (user_id);

alter table public.contracts enable row level security;

drop policy if exists "contracts owner read" on public.contracts;
create policy "contracts owner read" on public.contracts for select
  using (auth.uid() = user_id or public.is_staff());

drop policy if exists "contracts staff write" on public.contracts;
create policy "contracts staff write" on public.contracts for all
  using (public.is_staff());

-- ─── 5. Trigger: when bookings.status changes, queue a notification ────
create or replace function public.queue_booking_notification()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  k text;
  t text;
begin
  if TG_OP = 'INSERT' or NEW.status is distinct from OLD.status then
    if NEW.status = 'confirmed' then
      k := 'booking_confirmed';
      t := 'Your session is confirmed';
    elsif NEW.status = 'rejected' then
      k := 'booking_rejected';
      t := 'Your booking request was declined';
    elsif NEW.status = 'cancelled' then
      k := 'booking_rescheduled';
      t := 'Your session was cancelled';
    else
      return NEW;
    end if;

    insert into public.notifications (user_id, email, kind, title, body, ref_kind, ref_id, href)
    values (
      NEW.user_id,
      NEW.email,
      k,
      t,
      coalesce(NEW.rejection_reason, ''),
      'booking',
      NEW.id,
      '/dashboard'
    );
  end if;
  return NEW;
end;
$$;

drop trigger if exists bookings_notify on public.bookings;
create trigger bookings_notify
  after insert or update of status on public.bookings
  for each row execute procedure public.queue_booking_notification();


-- ═══════════════════════════════════════════════════════════════
-- SOURCE: lib/db/migrations/003_payments_checkout.sql
-- ═══════════════════════════════════════════════════════════════

-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║  Migration 003 — manual GCash / Maya checkout                        ║
-- ║                                                                      ║
-- ║  Brings the payments table (created in 002) in line with what the    ║
-- ║  Learning Hub checkout actually records: a customer-entered          ║
-- ║  transaction reference, payer details, and an admin verification     ║
-- ║  decision.                                                           ║
-- ║                                                                      ║
-- ║  Run AFTER 002_admin_features.sql in the Supabase SQL editor.        ║
-- ║  Idempotent — safe to re-run.                                        ║
-- ╚══════════════════════════════════════════════════════════════════════╝

-- ─── 1. Extend the payment enums to match the app vocabulary ───────────
-- 'maya' is the current brand name (formerly PayMaya); the app emits it.
do $$ begin
  alter type payment_method add value if not exists 'maya';
exception when others then null; end $$;

-- Manual verification statuses used by the admin Payments console.
do $$ begin
  alter type payment_status add value if not exists 'verified';
exception when others then null; end $$;
do $$ begin
  alter type payment_status add value if not exists 'rejected';
exception when others then null; end $$;

-- ─── 2. Columns the checkout + verification flow needs ─────────────────
alter table public.payments
  add column if not exists reference   text,
  add column if not exists description text,
  add column if not exists payer_name  text,
  add column if not exists payer_email text,
  add column if not exists reviewed_by text,
  add column if not exists reviewed_at timestamptz,
  add column if not exists course_id   text references public.courses on delete set null;

-- A customer can re-submit a reference, so the reference is not globally
-- unique — but a verified one should be. This partial index blocks
-- double-crediting the same GCash receipt.
--
-- Wrapped in an exception handler for one specific case: on a database
-- created before 'verified' was part of the enum declaration, the ALTER
-- above adds it and Postgres then refuses to use it in an index
-- predicate in the same transaction. Rather than aborting the whole
-- script, we skip and report — re-running the file afterwards creates
-- the index, because by then the value is committed. On a fresh database
-- the value already exists and this succeeds first time.
do $$ begin
  create unique index if not exists payments_verified_reference_idx
    on public.payments (reference)
    where status = 'verified';
exception when others then
  raise notice 'payments_verified_reference_idx skipped (%). Re-run this file once to create it.', sqlerrm;
end $$;

create index if not exists payments_course_idx on public.payments (course_id);
create index if not exists payments_status_idx on public.payments (status);

-- ─── 3. Notify the customer when a payment is verified ─────────────────
create or replace function public.queue_payment_notification()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if TG_OP = 'UPDATE' and NEW.status is distinct from OLD.status then
    if NEW.status = 'verified' then
      insert into public.notifications (user_id, email, kind, title, body, ref_kind, ref_id, href)
      values (
        NEW.user_id,
        NEW.payer_email,
        'payment_received',
        'Payment verified — access unlocked',
        coalesce(NEW.description, 'Your purchase') || ' is now fully unlocked. Enjoy!',
        'payment',
        NEW.id,
        '/dashboard'
      );
    elsif NEW.status = 'rejected' then
      insert into public.notifications (user_id, email, kind, title, body, ref_kind, ref_id, href)
      values (
        NEW.user_id,
        NEW.payer_email,
        'payment_due',
        'We couldn''t verify your payment',
        'We couldn''t match reference ' || coalesce(NEW.reference, '') ||
          '. Please double-check and re-submit.',
        'payment',
        NEW.id,
        '/learning-hub'
      );
    end if;
  end if;
  return NEW;
end;
$$;

drop trigger if exists payments_notify on public.payments;
create trigger payments_notify
  after update of status on public.payments
  for each row execute procedure public.queue_payment_notification();


-- ═══════════════════════════════════════════════════════════════
-- SOURCE: lib/db/migrations/004_accountant_role.sql
-- ═══════════════════════════════════════════════════════════════

-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║  Migration 004 — the accountant role + Finance console                ║
-- ║                                                                       ║
-- ║  Adds a fourth site role that owns the money and nothing else:        ║
-- ║  verify / reject / refund GCash + Maya payments, read the ledger,     ║
-- ║  pull monthly statements. Deliberately NOT an admin — an accountant   ║
-- ║  must not be able to publish courses or edit bookings.                ║
-- ║                                                                       ║
-- ║  Run AFTER 003_payments_checkout.sql in the Supabase SQL editor.      ║
-- ║  Idempotent — safe to re-run.                                         ║
-- ╚══════════════════════════════════════════════════════════════════════╝

-- ─── 1. Widen the profiles role constraint ─────────────────────────────
-- The check constraint from schema.sql only allowed client/admin/employee.
alter table public.profiles
  drop constraint if exists profiles_role_check;

alter table public.profiles
  add constraint profiles_role_check
  check (role in ('client', 'admin', 'employee', 'accountant'));

-- ─── 2. Role predicates used by RLS ────────────────────────────────────
-- is_staff() (from 002) intentionally still means "runs the business".
-- is_finance() means "may touch money" — accountants and admins.
create or replace function public.is_finance()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin', 'accountant')
  );
$$;

-- ─── 3. Payments: let finance read and write the ledger ────────────────
-- The owner-read policy stays as-is so customers still see their own
-- payments; this adds the finance lane on top.
drop policy if exists "payments finance read" on public.payments;
create policy "payments finance read" on public.payments for select
  using (public.is_finance());

drop policy if exists "payments finance write" on public.payments;
create policy "payments finance write" on public.payments for update
  using (public.is_finance())
  with check (public.is_finance());

-- ─── 4. Notifications: finance decisions notify the customer ───────────
-- Verifying or rejecting a payment inserts a notification row, so the
-- accountant needs insert rights even though they aren't staff.
drop policy if exists "notifications finance insert" on public.notifications;
create policy "notifications finance insert" on public.notifications for insert
  with check (public.is_finance());

-- ─── 5. Reconciliation notes ───────────────────────────────────────────
-- payments.notes already exists from 002; make sure it survived and add
-- the indexes the Finance console's filters lean on.
alter table public.payments
  add column if not exists notes text;

create index if not exists payments_created_idx
  on public.payments (created_at desc);

create index if not exists payments_method_idx
  on public.payments (method);

create index if not exists payments_reference_idx
  on public.payments (reference);

-- ─── 6. Audit log ──────────────────────────────────────────────────────
-- Checkout auto-verifies payments, so nothing gates the money. This log
-- is the control that replaces the gate: append-only, and the record of
-- who did what. Mirrors the AuditEvent type in lib/db/store.ts.
create table if not exists public.audit_log (
  id uuid primary key default uuid_generate_v4(),
  at timestamptz not null default now(),
  actor_name text not null,
  actor_email text,
  actor_role text not null,
  action text not null,
  entity_kind text not null,
  entity_id text,
  summary text not null,
  /** Signed: negative for reversals, so a SUM reads as net movement. */
  amount_centavos bigint,
  meta jsonb
);

create index if not exists audit_log_at_idx     on public.audit_log (at desc);
create index if not exists audit_log_action_idx on public.audit_log (action);
create index if not exists audit_log_entity_idx on public.audit_log (entity_id);

alter table public.audit_log enable row level security;

drop policy if exists "audit read finance" on public.audit_log;
create policy "audit read finance" on public.audit_log for select
  using (public.is_finance());

drop policy if exists "audit append finance" on public.audit_log;
create policy "audit append finance" on public.audit_log for insert
  with check (public.is_finance() or public.is_staff());

-- Deliberately NO update or delete policy: an audit entry that can be
-- edited isn't an audit entry.

-- ─── 7. Document labels on project docs ────────────────────────────────
-- What a file *is* (contract, invoice…) as opposed to its format, so
-- finance can find the contract an invoice is raised against.
alter table public.documents
  add column if not exists label text
  check (label is null or label in
    ('contract', 'invoice', 'receipt', 'proposal', 'brief', 'other'));

-- ─── 8. Invoices raised against a project lead ─────────────────────────
-- Separate from `payments` on purpose: payments are consumer checkout
-- (auto-cleared, immutable), invoices are consulting work billed to an
-- organisation and they legitimately move through states.
do $$ begin
  create type invoice_status as enum ('draft', 'sent', 'paid', 'void');
exception when duplicate_object then null; end $$;

create table if not exists public.invoices (
  id uuid primary key default uuid_generate_v4(),
  /** Issued once at creation and never recalculated, e.g. INV-2026-0004. */
  number text not null unique,
  lead_id uuid references public.leads on delete set null,
  lead_title text not null,
  customer_name text not null,
  customer_email text not null,
  organization text,
  /** [{description, quantity, unit_amount}] */
  items jsonb not null default '[]'::jsonb,
  /** Sum of items, stored so a historical invoice can't drift. */
  amount_centavos bigint not null,
  currency text not null default 'PHP',
  status invoice_status not null default 'draft',
  issued_at timestamptz not null default now(),
  due_at timestamptz not null,
  paid_at timestamptz,
  notes text,
  created_by text not null
);

create index if not exists invoices_lead_idx   on public.invoices (lead_id);
create index if not exists invoices_status_idx on public.invoices (status);
create index if not exists invoices_issued_idx on public.invoices (issued_at desc);

alter table public.invoices enable row level security;

drop policy if exists "invoices finance all" on public.invoices;
create policy "invoices finance all" on public.invoices for all
  using (public.is_finance())
  with check (public.is_finance());

-- Customers may read their own invoices.
drop policy if exists "invoices owner read" on public.invoices;
create policy "invoices owner read" on public.invoices for select
  using (customer_email = auth.jwt() ->> 'email' or public.is_finance());

-- ─── 9. Reporting view ─────────────────────────────────────────────────
-- Monthly net revenue = verified less refunds, matching lib/finance.ts
-- exactly. Handy for BI tools that shouldn't re-derive the rule.
create or replace view public.payments_monthly as
select
  date_trunc('month', created_at)                                    as month,
  count(*)                                                            as transactions,
  -- ::text here is harmless (a view body isn't an index predicate, so
  -- IMMUTABLE isn't required) and keeps the view creatable in the same
  -- transaction on databases where 'verified' was added by ALTER TYPE.
  count(*) filter (where status::text = 'verified')                     as verified_count,
  sum(amount_centavos) filter (where status::text = 'verified') / 100.0 as verified_php,
  sum(amount_centavos) filter (where status::text = 'refunded') / 100.0 as refunded_php,
  (
    coalesce(sum(amount_centavos) filter (where status::text = 'verified'), 0)
    - coalesce(sum(amount_centavos) filter (where status::text = 'refunded'), 0)
  ) / 100.0                                                              as net_php
from public.payments
group by 1
order by 1 desc;


-- ═══════════════════════════════════════════════════════════════
-- SOURCE: lib/db/migrations/005_leads_invoices_audit.sql
-- ═══════════════════════════════════════════════════════════════

-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║  Migration 005 — project leads, their documents, and the invoice     ║
-- ║  foreign key                                                          ║
-- ║                                                                       ║
-- ║  004 created audit_log and invoices, but project leads had no table   ║
-- ║  at all — they only ever lived in the demo file store. That's why     ║
-- ║  leads, contracts, invoices, and the audit log all vanished on        ║
-- ║  Vercel even with Supabase configured: those three APIs had no        ║
-- ║  Postgres path to route to.                                           ║
-- ║                                                                       ║
-- ║  Run AFTER 004_accountant_role.sql. Idempotent — safe to re-run.      ║
-- ╚══════════════════════════════════════════════════════════════════════╝

-- ─── 1. Project leads ──────────────────────────────────────────────────
-- ids are app-generated strings ("lead-<uuid>"), not bare uuids, so the
-- column is text. Matches ProjectLead in lib/db/store.ts.
create table if not exists public.project_leads (
  id             text primary key,
  title          text not null,
  customer_name  text not null,
  customer_email text not null,
  organization   text not null default '',
  owner          text not null default 'Coach Tina Sioson',
  status         text not null default 'active'
                 check (status in ('active', 'draft', 'archived')),
  started_at     timestamptz not null default now(),
  summary        text not null default ''
);

create index if not exists project_leads_email_idx
  on public.project_leads (lower(customer_email));
create index if not exists project_leads_status_idx
  on public.project_leads (status);

-- ─── 2. Documents attached to a lead ───────────────────────────────────
-- `data` holds base64 bytes. Fine for the demo and for contracts in the
-- low MBs; Supabase Storage is the upgrade when files get large.
create table if not exists public.project_lead_docs (
  id          text primary key,
  lead_id     text not null references public.project_leads on delete cascade,
  name        text not null,
  size        text not null default '',
  byte_size   bigint not null default 0,
  kind        text not null default 'other',
  /** What the document *is*, as opposed to its file format. */
  label       text check (label is null or label in
                ('contract', 'invoice', 'receipt', 'proposal', 'brief', 'other')),
  mime_type   text not null default 'application/octet-stream',
  data        text,
  uploaded_at timestamptz not null default now(),
  uploaded_by text not null default 'Coach Tina'
);

create index if not exists project_lead_docs_lead_idx
  on public.project_lead_docs (lead_id);
create index if not exists project_lead_docs_label_idx
  on public.project_lead_docs (label);

-- ─── 3. Point invoices at the real leads table ─────────────────────────
-- 004 declared lead_id as uuid referencing public.leads. App lead ids are
-- text, so re-point it at project_leads.
do $$ begin
  alter table public.invoices drop constraint if exists invoices_lead_id_fkey;
exception when others then null; end $$;

do $$ begin
  alter table public.invoices alter column lead_id type text using lead_id::text;
exception when others then null; end $$;

do $$ begin
  alter table public.invoices
    add constraint invoices_lead_id_fkey
    foreign key (lead_id) references public.project_leads on delete set null;
exception when duplicate_object then null; end $$;

-- ─── 4. RLS ────────────────────────────────────────────────────────────
alter table public.project_leads     enable row level security;
alter table public.project_lead_docs enable row level security;

-- Staff and finance run engagements; customers see only their own lead.
drop policy if exists "leads staff all" on public.project_leads;
create policy "leads staff all" on public.project_leads for all
  using (public.is_staff() or public.is_finance())
  with check (public.is_staff() or public.is_finance());

drop policy if exists "leads owner read" on public.project_leads;
create policy "leads owner read" on public.project_leads for select
  using (lower(customer_email) = lower(auth.jwt() ->> 'email'));

drop policy if exists "lead docs staff all" on public.project_lead_docs;
create policy "lead docs staff all" on public.project_lead_docs for all
  using (public.is_staff() or public.is_finance())
  with check (public.is_staff() or public.is_finance());

drop policy if exists "lead docs owner read" on public.project_lead_docs;
create policy "lead docs owner read" on public.project_lead_docs for select
  using (exists (
    select 1 from public.project_leads l
    where l.id = project_lead_docs.lead_id
      and lower(l.customer_email) = lower(auth.jwt() ->> 'email')
  ));


-- ═══════════════════════════════════════════════════════════════
-- SOURCE: lib/db/migrations/006_notification_kinds.sql
-- ═══════════════════════════════════════════════════════════════

-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║  Migration 006 — event notification kinds                             ║
-- ║                                                                       ║
-- ║  002 declared notifications.kind with a CHECK list that predates the  ║
-- ║  Events feature, so 'event_registered' and 'event_reminder' — both    ║
-- ║  emitted by the app and present in the Notification type — were       ║
-- ║  rejected by the database. This widens the list to match the app.     ║
-- ║                                                                       ║
-- ║  Run AFTER 005. Idempotent — safe to re-run.                          ║
-- ╚══════════════════════════════════════════════════════════════════════╝

alter table public.notifications
  drop constraint if exists notifications_kind_check;

alter table public.notifications
  add constraint notifications_kind_check
  check (kind in (
    'booking_confirmed',
    'booking_rejected',
    'booking_rescheduled',
    'booking_reminder',
    'session_link_ready',
    'event_registered',
    'event_reminder',
    'contract_shared',
    'payment_due',
    'payment_received',
    'general'
  ));


-- ═══════════════════════════════════════════════════════════════
-- SOURCE: lib/db/migrations/007_event_registrations.sql
-- ═══════════════════════════════════════════════════════════════

-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║  Migration 007 — event registrations                                  ║
-- ║                                                                       ║
-- ║  This table was referenced by the app from the beginning but never    ║
-- ║  created in SQL — it only ever existed in the demo file store. Once   ║
-- ║  Supabase was connected, every page that counts event registrations   ║
-- ║  threw a server-side exception: /admin, /admin/analytics,             ║
-- ║  /admin/events and /dashboard.                                        ║
-- ║                                                                       ║
-- ║  Run AFTER 006. Idempotent — safe to re-run.                          ║
-- ╚══════════════════════════════════════════════════════════════════════╝

create table if not exists public.event_registrations (
  id           uuid primary key default uuid_generate_v4(),
  event_slug   text not null,
  name         text not null,
  email        text not null,
  organization text,
  notes        text,
  /** Marked by staff after the session runs. */
  attended     boolean not null default false,
  user_id      uuid references auth.users on delete set null,
  created_at   timestamptz not null default now(),
  /** One seat per email per event — the register endpoint upserts on this. */
  unique (event_slug, email)
);

create index if not exists event_registrations_slug_idx
  on public.event_registrations (event_slug);
create index if not exists event_registrations_email_idx
  on public.event_registrations (lower(email));
create index if not exists event_registrations_user_idx
  on public.event_registrations (user_id);

alter table public.event_registrations enable row level security;

-- Anyone may register for a public event, including signed-out visitors.
drop policy if exists "event registrations insert" on public.event_registrations;
create policy "event registrations insert" on public.event_registrations for insert
  with check (true);

-- Attendees see their own seat; staff and finance see the whole list.
drop policy if exists "event registrations read" on public.event_registrations;
create policy "event registrations read" on public.event_registrations for select
  using (
    auth.uid() = user_id
    or lower(email) = lower(auth.jwt() ->> 'email')
    or public.is_staff()
    or public.is_finance()
  );

drop policy if exists "event registrations staff write" on public.event_registrations;
create policy "event registrations staff write" on public.event_registrations for update
  using (public.is_staff())
  with check (public.is_staff());


-- ═══════════════════════════════════════════════════════════════
-- SOURCE: lib/db/migrations/008_course_materials.sql
-- ═══════════════════════════════════════════════════════════════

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


-- ═══════════════════════════════════════════════════════════════
-- SOURCE: lib/db/migrations/009_installments_and_cash.sql
-- ═══════════════════════════════════════════════════════════════

-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║  Migration 009 — payment plans, cash encoding, and pending bookings  ║
-- ║                                                                      ║
-- ║  Three changes that go together, because they're one story: an       ║
-- ║  engagement is contracted for a total, that total is paid in         ║
-- ║  tranches, and a tranche can arrive through the gateway *or* as      ║
-- ║  cash the accountant keys in. A payment now points at the invoice    ║
-- ║  and instalment it settles, which is what makes a running balance    ║
-- ║  possible at all.                                                    ║
-- ║                                                                      ║
-- ║  The booking lifecycle moves with them: a booking is a request, not  ║
-- ║  a confirmation, and it waits for someone to approve or decline it.  ║
-- ║                                                                      ║
-- ║  Also repairs two column types that never matched what the app       ║
-- ║  sends — see sections 1 and 5.                                       ║
-- ║                                                                      ║
-- ║  Run AFTER 008. Idempotent — safe to re-run.                         ║
-- ╚══════════════════════════════════════════════════════════════════════╝

-- ─── 1. Invoice ids are app-generated strings ──────────────────────────
-- 004 declared invoices.id as uuid, but the app mints "inv-<uuid>" — so
-- every insert against a real database failed. Same repair 005 applied
-- to lead_id, and a prerequisite for the text foreign key in section 3.
do $$ begin
  alter table public.invoices alter column id drop default;
exception when others then null; end $$;

do $$ begin
  alter table public.invoices alter column id type text using id::text;
exception when others then null; end $$;

-- ─── 2. Invoice payment plans ──────────────────────────────────────────
-- jsonb array of { id, label, amount, due_at }. Amounts are stored, not
-- derived from a percentage, so an uneven split can't drift by a peso.
-- An empty array means "due in full on due_at" — the app backfills that
-- shape on read, so invoices raised before this migration keep working
-- untouched.
alter table public.invoices
  add column if not exists installments jsonb not null default '[]'::jsonb;

-- The signed contract the invoice was raised against.
alter table public.invoices
  add column if not exists contract_doc_id text;

do $$ begin
  alter table public.invoices
    add constraint invoices_contract_doc_fkey
    foreign key (contract_doc_id)
    references public.project_lead_docs on delete set null;
exception when duplicate_object then null;
          when others then null; end $$;

-- ─── 3. Payments settle invoices ───────────────────────────────────────
alter table public.payments
  add column if not exists invoice_id text;

alter table public.payments
  add column if not exists installment_id text;

do $$ begin
  alter table public.payments
    add constraint payments_invoice_fkey
    foreign key (invoice_id) references public.invoices on delete set null;
exception when duplicate_object then null;
          when others then null; end $$;

create index if not exists payments_invoice_idx
  on public.payments (invoice_id);

-- ─── 4. Cash as a payment method ───────────────────────────────────────
-- Money handed over in person. Added as its own statement: Postgres
-- won't let a freshly added enum value be used later in the same
-- transaction, and the app writes it immediately.
do $$ begin
  alter type payment_method add value if not exists 'cash';
exception when others then null; end $$;

-- ─── 5. Bookings can be declined ───────────────────────────────────────
-- booking_status never had 'rejected', so declining a request errored
-- out against a real database even though the app has always had the
-- state and the admin console has always offered the button.
do $$ begin
  alter type booking_status add value if not exists 'rejected';
exception when others then null; end $$;

-- New bookings arrive as requests. Existing rows are left alone: a
-- booking already confirmed stays confirmed.
alter table public.bookings
  alter column status set default 'pending';

-- ─── 6. Notification kind for the acknowledgement ──────────────────────
-- Widens the 006 list by one: the "we've got your request" message sent
-- the moment a booking is submitted.
alter table public.notifications
  drop constraint if exists notifications_kind_check;

alter table public.notifications
  add constraint notifications_kind_check
  check (kind in (
    'booking_requested',
    'booking_confirmed',
    'booking_rejected',
    'booking_rescheduled',
    'booking_reminder',
    'session_link_ready',
    'event_registered',
    'event_reminder',
    'contract_shared',
    'payment_due',
    'payment_received',
    'general'
  ));


-- ═══════════════════════════════════════════════════════════════
-- SOURCE: lib/db/migrations/010_schedule_blocks.sql
-- ═══════════════════════════════════════════════════════════════

-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║  Migration 010 — blocked time                                        ║
-- ║                                                                      ║
-- ║  Approving and declining are answers to a customer's request. This   ║
-- ║  is the third thing the calendar needs: the team saying "I'm not     ║
-- ║  available" before anyone asks, so the slot is never offered.        ║
-- ║                                                                      ║
-- ║  Kept out of `bookings` deliberately. A block isn't a session that   ║
-- ║  someone requested and it has no attendee, no status and no          ║
-- ║  decision to make — folding it into bookings would mean every query  ║
-- ║  that counts sessions has to remember to exclude a fake one.         ║
-- ║                                                                      ║
-- ║  Run AFTER 009. Idempotent — safe to re-run.                         ║
-- ╚══════════════════════════════════════════════════════════════════════╝

create table if not exists public.schedule_blocks (
  id          text primary key,
  /** Local calendar date, YYYY-MM-DD. Stored as date, not timestamptz:
      "the 14th is off" is a statement about a day in Manila, not an
      instant, and shouldn't shift with the reader's timezone. */
  date        date not null,
  /** "HH:MM" for a single slot; null closes the whole day. */
  time        text check (time is null or time ~ '^[0-9]{2}:[0-9]{2}$'),
  /** Internal note. Sent to anyone whose request has to be declined,
      so it's written to be client-readable. */
  reason      text,
  created_by  text not null,
  created_at  timestamptz not null default now()
);

create index if not exists schedule_blocks_date_idx
  on public.schedule_blocks (date);

-- One row per slot per day, and one whole-day row per day. Stops a
-- double-click from stacking duplicate blocks on the same time.
create unique index if not exists schedule_blocks_day_slot_idx
  on public.schedule_blocks (date, coalesce(time, 'ALL'));

alter table public.schedule_blocks enable row level security;

-- Anyone may read: the booking picker has to know what's unavailable,
-- and it runs for signed-out visitors too. `reason` is never returned
-- to customers by the API — see app/api/schedule/availability/route.ts.
drop policy if exists "schedule blocks public read" on public.schedule_blocks;
create policy "schedule blocks public read" on public.schedule_blocks for select
  using (true);

drop policy if exists "schedule blocks staff write" on public.schedule_blocks;
create policy "schedule blocks staff write" on public.schedule_blocks for all
  using (public.is_staff())
  with check (public.is_staff());


-- ═══════════════════════════════════════════════════════════════
-- SOURCE: lib/db/migrations/011_invoice_vat.sql
-- ═══════════════════════════════════════════════════════════════

-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║  Migration 011 — VAT on invoices                                     ║
-- ║                                                                      ║
-- ║  A Philippine consulting invoice billed to a corporate client shows  ║
-- ║  VAT as its own line: the client needs it to claim the input tax.    ║
-- ║  So an invoice now carries a subtotal and the rate it was issued at, ║
-- ║  alongside the total it already had.                                 ║
-- ║                                                                      ║
-- ║  The rate is stored per invoice, not read from config at display     ║
-- ║  time. If the firm's VAT registration changes, every invoice already ║
-- ║  sent must still say what it said — a claim is issued at a moment    ║
-- ║  in time and cannot be retroactively rewritten by a settings change. ║
-- ║                                                                      ║
-- ║  `amount_centavos` keeps its meaning: what the customer owes, tax    ║
-- ║  included. Instalments, payments and balances all work off it, so    ║
-- ║  none of that arithmetic has to learn about tax.                     ║
-- ║                                                                      ║
-- ║  Existing rows: subtotal defaults to null and rate to 0, which the   ║
-- ║  app reads as "subtotal = amount, no tax line" — exactly what those  ║
-- ║  invoices were. No total moves.                                      ║
-- ║                                                                      ║
-- ║  Run AFTER 010. Idempotent — safe to re-run.                         ║
-- ╚══════════════════════════════════════════════════════════════════════╝

-- Null means "issued before VAT was modelled" — read back as equal to
-- amount_centavos rather than defaulted to zero, which would make every
-- historical invoice look like it was entirely tax.
alter table public.invoices
  add column if not exists subtotal_centavos bigint;

alter table public.invoices
  add column if not exists vat_rate numeric(5,4) not null default 0;

do $$ begin
  alter table public.invoices
    add constraint invoices_vat_rate_check check (vat_rate >= 0 and vat_rate <= 1);
exception when duplicate_object then null;
          when others then null; end $$;

-- Line items are jsonb, so the per-item `unit` field ("item" | "hour",
-- absent meaning "item") needs no migration. It's noted here so the
-- shape of that column is documented in one place:
--
--   [{ description, quantity, unit_amount, unit? }]
--
-- "hour" prints as RATE/HR × HOURS on the invoice document — the same
-- arithmetic, said the way a time-and-materials engagement is billed.


-- ═══════════════════════════════════════════════════════════════
-- SOURCE: lib/db/migrations/012_app_settings.sql
-- ═══════════════════════════════════════════════════════════════

-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║  Migration 012 — runtime settings                                    ║
-- ║                                                                      ║
-- ║  One key-value row per switch an admin can flip without a redeploy.  ║
-- ║  Today that is `ai_enabled`, the master switch for the optional      ║
-- ║  Claude layer in lib/clairea.                                        ║
-- ║                                                                      ║
-- ║  Deliberately not an env var: an env var change needs a rebuild on   ║
-- ║  Vercel, and a kill switch you have to redeploy to pull is not a     ║
-- ║  kill switch. This is the one piece of configuration that has to be  ║
-- ║  changeable while something is going wrong.                          ║
-- ║                                                                      ║
-- ║  Run AFTER 011. Idempotent — safe to re-run.                         ║
-- ╚══════════════════════════════════════════════════════════════════════╝

create table if not exists public.app_settings (
  key        text primary key,
  /** jsonb so a future switch can hold something richer than a boolean. */
  value      jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by text
);

-- The default is written explicitly rather than left absent, so the
-- switch reads as a deliberate "off" rather than a missing row that some
-- later caller might interpret as "unset, therefore on".
insert into public.app_settings (key, value)
values ('ai_enabled', 'false'::jsonb)
on conflict (key) do nothing;

alter table public.app_settings enable row level security;

-- Staff read the switches; only admins flip them. An accountant has no
-- business enabling a feature that spends money per request.
drop policy if exists "settings staff read" on public.app_settings;
create policy "settings staff read" on public.app_settings for select
  using (public.is_staff() or public.is_finance());

drop policy if exists "settings admin write" on public.app_settings;
create policy "settings admin write" on public.app_settings for all
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'admin'
    )
  );


-- ═══════════════════════════════════════════════════════════════
-- SOURCE: lib/db/migrations/013_clairea_escalation.sql
-- ═══════════════════════════════════════════════════════════════

-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║  Migration 013 — Clairéa escalation context                          ║
-- ║                                                                      ║
-- ║  When Clairéa can't answer, it hands the question to the team along  ║
-- ║  with the conversation that led there. Two columns carry that: where ║
-- ║  the inquiry came from, and the chat itself.                         ║
-- ║                                                                      ║
-- ║  The transcript is a column rather than text appended to `message`   ║
-- ║  on purpose. `message` is what the customer wrote and is what gets   ║
-- ║  read first; a conversation pasted into it buries the actual ask     ║
-- ║  under a wall of chat and can't be filtered on afterwards.           ║
-- ║                                                                      ║
-- ║  Run AFTER 012. Idempotent — safe to re-run.                         ║
-- ╚══════════════════════════════════════════════════════════════════════╝

alter table public.contact_requests
  add column if not exists source text not null default 'site'
  check (source in ('site', 'clairea'));

-- Null for every inquiry typed straight into the contact form; populated
-- only when Clairéa escalated. Shape mirrors ClaireaEscalation in
-- lib/db/store.ts:
--   { question, reply, transcript: [{role, text}], escalated_at }
alter table public.contact_requests
  add column if not exists ai_context jsonb;

-- The admin console leads with escalated inquiries, so this is the index
-- that list actually sorts on.
create index if not exists contact_requests_source_idx
  on public.contact_requests (source, created_at desc);


-- ═══════════════════════════════════════════════════════════════
-- SOURCE: lib/db/migrations/014_lead_meetings.sql
-- ═══════════════════════════════════════════════════════════════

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


-- ═══════════════════════════════════════════════════════════════
-- SOURCE: lib/db/migrations/015_meeting_files.sql
-- ═══════════════════════════════════════════════════════════════

-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║  Migration 015 — files belong to a meeting                           ║
-- ║                                                                      ║
-- ║  Documents shared with a client are shared *at* something: the deck  ║
-- ║  from the second session, the minutes of the fourth. Until now they  ║
-- ║  landed in one flat pile on the lead, so a client opening their      ║
-- ║  dashboard saw twenty files and no way to tell which belonged to     ║
-- ║  the meeting they were trying to remember.                           ║
-- ║                                                                      ║
-- ║  A nullable column rather than a new table: these are the same       ║
-- ║  documents, filed against a session instead of loose. Null keeps its ║
-- ║  meaning — the contract and the proposal belong to the engagement    ║
-- ║  as a whole and never to one meeting.                                ║
-- ║                                                                      ║
-- ║  Run AFTER 014. Idempotent — safe to re-run.                         ║
-- ╚══════════════════════════════════════════════════════════════════════╝

alter table public.project_lead_docs
  add column if not exists meeting_id text
  references public.lead_meetings on delete set null;

-- Deleting a meeting must not delete the paperwork that was shared at
-- it, hence ON DELETE SET NULL above: the file falls back to belonging
-- to the engagement, which is where it lived before this migration.

create index if not exists project_lead_docs_meeting_idx
  on public.project_lead_docs (meeting_id)
  where meeting_id is not null;


-- ═══════════════════════════════════════════════════════════════
-- SOURCE: lib/db/migrations/016_course_builder.sql
-- ═══════════════════════════════════════════════════════════════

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


-- ─── 017 — a booking's preferred times ─────────────────────────────────
-- See lib/db/migrations/017_booking_preferred_times.sql.
alter table public.bookings
  add column if not exists preferred_times text[];

alter table public.bookings
  drop constraint if exists bookings_preferred_times_check;

alter table public.bookings
  add constraint bookings_preferred_times_check
  check (
    preferred_times is null
    or (
      cardinality(preferred_times) between 1 and 3
      and array_to_string(preferred_times, ',') ~ '^([0-2]?[0-9]:[0-5][0-9])(,[0-2]?[0-9]:[0-5][0-9]){0,2}$'
    )
  );


-- ─── 019 — the newsletter as a feed ────────────────────────────────────
-- See lib/db/migrations/019_newsletter_feed.sql.
create table if not exists public.newsletter_comments (
  id           text primary key,
  post_slug    text not null,
  author_name  text not null,
  author_email text,
  body         text not null check (char_length(body) between 1 and 2000),
  created_at   timestamptz not null default now()
);

create index if not exists newsletter_comments_post_idx
  on public.newsletter_comments (post_slug, created_at);

alter table public.newsletter_comments enable row level security;

alter table public.subscribers
  add column if not exists name text;
