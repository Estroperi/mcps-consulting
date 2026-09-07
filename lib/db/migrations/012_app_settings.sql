-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║  Migration 012 — runtime settings                                    ║
-- ║                                                                      ║
-- ║  One key-value row per switch an admin can flip without a redeploy.  ║
-- ║  Today that is `ai_enabled`, the master switch for the optional      ║
-- ║  Claude layer in lib/clairea.                                        ║
-- ║                                                                      ║
-- ║  Deliberately not an env var: an env var change needs a rebuild on   ║
-- ║  Vercel, and a kill switch you have to redeploy to pull is not a     ║
-- ║  kill switch. This is the one piece of configuration that has to be  ║
-- ║  changeable while something is going wrong.                          ║
-- ║                                                                      ║
-- ║  Run AFTER 011. Idempotent — safe to re-run.                         ║
-- ╚══════════════════════════════════════════════════════════════════════╝

create table if not exists public.app_settings (
  key        text primary key,
  /** jsonb so a future switch can hold something richer than a boolean. */
  value      jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by text
);

-- The default is written explicitly rather than left absent, so the
-- switch reads as a deliberate "off" rather than a missing row that some
-- later caller might interpret as "unset, therefore on".
insert into public.app_settings (key, value)
values ('ai_enabled', 'false'::jsonb)
on conflict (key) do nothing;

alter table public.app_settings enable row level security;

-- Staff read the switches; only admins flip them. An accountant has no
-- business enabling a feature that spends money per request.
drop policy if exists "settings staff read" on public.app_settings;
create policy "settings staff read" on public.app_settings for select
  using (public.is_staff() or public.is_finance());

drop policy if exists "settings admin write" on public.app_settings;
create policy "settings admin write" on public.app_settings for all
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'admin'
    )
  );
