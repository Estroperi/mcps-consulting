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
