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
