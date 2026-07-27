-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║  Migration 003 — manual GCash / Maya checkout                        ║
-- ║                                                                      ║
-- ║  Brings the payments table (created in 002) in line with what the    ║
-- ║  Learning Hub checkout actually records: a customer-entered          ║
-- ║  transaction reference, payer details, and an admin verification     ║
-- ║  decision.                                                           ║
-- ║                                                                      ║
-- ║  Run AFTER 002_admin_features.sql in the Supabase SQL editor.        ║
-- ║  Idempotent — safe to re-run.                                        ║
-- ╚══════════════════════════════════════════════════════════════════════╝

-- ─── 1. Extend the payment enums to match the app vocabulary ───────────
-- 'maya' is the current brand name (formerly PayMaya); the app emits it.
do $$ begin
  alter type payment_method add value if not exists 'maya';
exception when others then null; end $$;

-- Manual verification statuses used by the admin Payments console.
do $$ begin
  alter type payment_status add value if not exists 'verified';
exception when others then null; end $$;
do $$ begin
  alter type payment_status add value if not exists 'rejected';
exception when others then null; end $$;

-- ─── 2. Columns the checkout + verification flow needs ─────────────────
alter table public.payments
  add column if not exists reference   text,
  add column if not exists description text,
  add column if not exists payer_name  text,
  add column if not exists payer_email text,
  add column if not exists reviewed_by text,
  add column if not exists reviewed_at timestamptz,
  add column if not exists course_id   text references public.courses on delete set null;

-- A customer can re-submit a reference, so the reference is not globally
-- unique — but a verified one should be. This partial index blocks
-- double-crediting the same GCash receipt.
--
-- Wrapped in an exception handler for one specific case: on a database
-- created before 'verified' was part of the enum declaration, the ALTER
-- above adds it and Postgres then refuses to use it in an index
-- predicate in the same transaction. Rather than aborting the whole
-- script, we skip and report — re-running the file afterwards creates
-- the index, because by then the value is committed. On a fresh database
-- the value already exists and this succeeds first time.
do $$ begin
  create unique index if not exists payments_verified_reference_idx
    on public.payments (reference)
    where status = 'verified';
exception when others then
  raise notice 'payments_verified_reference_idx skipped (%). Re-run this file once to create it.', sqlerrm;
end $$;

create index if not exists payments_course_idx on public.payments (course_id);
create index if not exists payments_status_idx on public.payments (status);

-- ─── 3. Notify the customer when a payment is verified ─────────────────
create or replace function public.queue_payment_notification()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if TG_OP = 'UPDATE' and NEW.status is distinct from OLD.status then
    if NEW.status = 'verified' then
      insert into public.notifications (user_id, email, kind, title, body, ref_kind, ref_id, href)
      values (
        NEW.user_id,
        NEW.payer_email,
        'payment_received',
        'Payment verified — access unlocked',
        coalesce(NEW.description, 'Your purchase') || ' is now fully unlocked. Enjoy!',
        'payment',
        NEW.id,
        '/dashboard'
      );
    elsif NEW.status = 'rejected' then
      insert into public.notifications (user_id, email, kind, title, body, ref_kind, ref_id, href)
      values (
        NEW.user_id,
        NEW.payer_email,
        'payment_due',
        'We couldn''t verify your payment',
        'We couldn''t match reference ' || coalesce(NEW.reference, '') ||
          '. Please double-check and re-submit.',
        'payment',
        NEW.id,
        '/learning-hub'
      );
    end if;
  end if;
  return NEW;
end;
$$;

drop trigger if exists payments_notify on public.payments;
create trigger payments_notify
  after update of status on public.payments
  for each row execute procedure public.queue_payment_notification();
