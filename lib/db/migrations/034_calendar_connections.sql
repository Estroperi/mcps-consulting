-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║  Migration 034 — Google Calendar connections                         ║
-- ║                                                                      ║
-- ║  A consultant links their own Google Calendar from Manage profile.   ║
-- ║  Their real busy times then close slots on the booking calendar,     ║
-- ║  and approving a booking puts it on their calendar with a Google     ║
-- ║  Meet link, so the link is no longer pasted by hand.                 ║
-- ║                                                                      ║
-- ║  The refresh token is stored ENCRYPTED (AES-256-GCM, key from the    ║
-- ║  server's env) and the table has RLS on with no policies: only the   ║
-- ║  server's service role can read it. No browser ever sees a token.    ║
-- ║                                                                      ║
-- ║  Run AFTER 033. Idempotent — safe to re-run.                         ║
-- ╚══════════════════════════════════════════════════════════════════════╝

create table if not exists public.calendar_connections (
  user_id           text primary key,
  user_email        text not null,
  user_name         text,
  google_email      text not null,
  refresh_token_enc text not null,
  /** When true, this consultant's busy times close slots for customers. */
  takes_bookings    boolean not null default true,
  /** 'connected', or 'reconnect' when Google refused the token
      (access removed, password changed, 6 months unused). */
  status            text not null default 'connected'
                    check (status in ('connected', 'reconnect')),
  last_error        text,
  connected_at      timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

alter table public.calendar_connections enable row level security;
-- No policies on purpose: anon and signed-in users can read nothing.

-- The Google Calendar event made when a booking is approved, so a later
-- cancel or time change can update the same event instead of adding one.
alter table public.bookings
  add column if not exists gcal_event_id text,
  add column if not exists gcal_owner_id text;
