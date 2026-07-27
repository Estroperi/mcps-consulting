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
