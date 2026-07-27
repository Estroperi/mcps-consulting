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
