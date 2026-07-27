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

-- ─── 8. Reporting view ─────────────────────────────────────────────────
-- Monthly net revenue = verified less refunds, matching lib/finance.ts
-- exactly. Handy for BI tools that shouldn't re-derive the rule.
create or replace view public.payments_monthly as
select
  date_trunc('month', created_at)                                    as month,
  count(*)                                                            as transactions,
  count(*) filter (where status = 'verified')                        as verified_count,
  sum(amount_centavos) filter (where status = 'verified') / 100.0    as verified_php,
  sum(amount_centavos) filter (where status = 'refunded') / 100.0    as refunded_php,
  (
    coalesce(sum(amount_centavos) filter (where status = 'verified'), 0)
    - coalesce(sum(amount_centavos) filter (where status = 'refunded'), 0)
  ) / 100.0                                                           as net_php
from public.payments
group by 1
order by 1 desc;
