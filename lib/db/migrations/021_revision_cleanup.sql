-- 021 · Revision cleanup: the test records out, inquiry dates into
--       June–July 2026 (DATA ONLY — no schema change)
--
-- From the client's revision list. Every row is named by its id, read from
-- the live database on 27 September 2026, so nothing else is touched and
-- running it twice does nothing the second time.
--
-- 1. Project leads — the five the team named on 29 September 2026: sas,
--    sda, mariposa, Testing123 and Altavista Capital. "The rest stay": XYZ
--    Company, and the Aboitiz, Mariposa Group and Tessera Tech engagements.
--    (The first version of this file, 27 September, took every lead but
--    XYZ Company; it was never run, and the newer list replaces it.) Their
--    documents and sessions go with them: those foreign keys cascade.
--
-- 2. The invoices raised on those leads — Testing123's and sas's — and
--    any payment made against them. An invoice's lead link is "on delete
--    set null", so without this the accountant's pages would keep them and
--    link to engagements that no longer exist. Mariposa Group's three
--    invoices and XYZ Company's INV-2026-0006 stay.
--
-- 3. Inquiries — the five sample ones named below go, and Trisha
--    Balbuena's first three are dated into June–July 2026 in the order she
--    sent them. The two sent through Clairéa on 28 September stay as they
--    are.
--
-- 4. The test booking "ewsaewf" (affsda@gmai.com), and the notification
--    it sent.

begin;

-- ─── 2. Invoices on the leads being removed (before the leads) ──────────
delete from public.payments
 where invoice_id in (
   'inv-23f7fc34-2f8a-45ac-9129-201859c66fce', -- INV-2026-0004 · Testing123
   'inv-1c08783a-6fa6-4c4f-9097-7fc28f0e9b9c'  -- INV-2026-0005 · sas
 );

delete from public.invoices
 where id in (
   'inv-23f7fc34-2f8a-45ac-9129-201859c66fce',
   'inv-1c08783a-6fa6-4c4f-9097-7fc28f0e9b9c'
 );

-- ─── 1. Project leads ────────────────────────────────────────────────────
delete from public.project_leads
 where id in (
   'lead-altavista-feedback',                    -- Altavista Capital · Feedback fluency workshops
   'lead-9e46079a-6a67-435f-bc60-f22bbb71e184',  -- Testing123
   'lead-349889ee-e60b-4861-a611-bac84e3ceb96',  -- mariposa
   'lead-b4ef1e17-bbae-4717-a207-c54a6489e4e5',  -- sda
   'lead-5d3fd259-1569-4090-ba6d-14b54fe501ba'   -- sas
 );

-- ─── 3. Inquiries ────────────────────────────────────────────────────────
delete from public.contact_requests
 where id in (
   '78c4d40a-c26c-4227-a9cc-8388d148909b',  -- Abby Lim
   'd2a1430d-49c1-4203-9e9d-0f7cd9ed12b3',  -- Iansantos
   'f32d4d74-a4f9-4ade-829c-a44818ed4eca',  -- Hannah Tanjuatco
   '70f6acbf-1ca4-40c4-9c12-58ef44f1be5e',  -- Vania Cruz
   '162cce69-1509-4438-8b13-71e7bf4fa1a6'   -- Karen Bautista
 );

update public.contact_requests set created_at = '2026-06-18 09:44:10+08'
 where id = '9ad1425d-8a0c-4e24-89e7-9c7fd352c4b2';
update public.contact_requests set created_at = '2026-07-06 14:20:20+08'
 where id = '97beb5a2-a3ee-4a98-be4b-ae38791cf76c';
update public.contact_requests set created_at = '2026-07-21 10:21:39+08'
 where id = 'b885acb0-e403-47ce-8359-ccee6e995bd0';

-- ─── 4. The test booking ─────────────────────────────────────────────────
delete from public.notifications
 where ref_kind = 'booking'
   and ref_id = 'ea64a641-af7e-455b-97ad-dc1d2dc55aee';

delete from public.bookings
 where id = 'ea64a641-af7e-455b-97ad-dc1d2dc55aee';

commit;

-- To check afterwards (each should return what the comment says):
--   select title from public.project_leads;   -- XYZ Company, Aboitiz, Mariposa Group, Tessera Tech
--   select number from public.invoices;       -- INV-2026-0001, -0002, -0003, -0006
--   select name, created_at from public.contact_requests;    -- Trisha ×3, Jun–Jul 2026
--   select count(*) from public.bookings where name = 'ewsaewf';  -- 0
