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
