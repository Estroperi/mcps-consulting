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
