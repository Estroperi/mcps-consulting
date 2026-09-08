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
