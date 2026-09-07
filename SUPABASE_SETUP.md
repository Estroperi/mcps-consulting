# Connecting Supabase — step by step

Do these in order. Steps 1–3 take about five minutes; step 4 is one paste;
step 5 is one command.

When you're done, everything persists: invoices, contracts, notes, the
audit log, bookings, enrollments. The "Demo mode — changes won't stick"
banner disappears on its own.

---

## Before you start: what you have and what's missing

| Item | Status |
|---|---|
| Project URL — `https://mmngskjjhkazythzwnsy.supabase.co` | ✅ have it |
| Publishable (anon) key — `sb_publishable_Xvct…` | ✅ have it |
| **Service role (secret) key** | ❌ **still needed** |
| Database tables | ❌ project is empty |
| Demo data + login accounts | ❌ not created yet |

The anon key is safe to be public — it ships to the browser by design.
The **service role key is a secret**: it bypasses every security rule.
Never commit it, never paste it into a public repo or a screenshot.

---

## Step 1 — Get the service role key

1. Open <https://supabase.com/dashboard>
2. Pick your project → **Project Settings** (gear, bottom-left) → **API Keys**
3. Find **`service_role`** (it may be labelled *secret* and start with
   `sb_secret_…`). Click **Reveal**, then copy it.

> If you only see the publishable key, look for a **"Legacy API keys"** or
> **"Show secret keys"** toggle on the same page.

---

## Step 2 — Put the keys in `.env.local` (for local development)

`.env.local` already exists in the project root with the first two values
filled in. Open it and paste your key onto the third line:

```env
NEXT_PUBLIC_SUPABASE_URL=https://mmngskjjhkazythzwnsy.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_Xvct4EiRg7OAgnJrn4IUqg_m0u-JJq2
SUPABASE_SERVICE_ROLE_KEY=<paste it here>
```

`.env.local` is git-ignored, so it will never be committed.

---

## Step 3 — Put the same three in Vercel (for the live site)

1. <https://vercel.com> → your `mcps-consulting` project → **Settings** →
   **Environment Variables**
2. Add all three, ticking **Production**, **Preview**, and **Development**
   for each:

   | Name | Value |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | `https://mmngskjjhkazythzwnsy.supabase.co` |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `sb_publishable_Xvct4EiRg7OAgnJrn4IUqg_m0u-JJq2` |
   | `SUPABASE_SERVICE_ROLE_KEY` | your secret key |

3. **Deployments** → the newest one → **⋯** → **Redeploy**.
   Environment variables only apply to a *new* build. The `NEXT_PUBLIC_*` pair
   is baked into the browser bundle at build time, so a value changed in the
   dashboard does nothing until you rebuild.

---

## Step 4 — Create the tables

1. Supabase dashboard → **SQL Editor** → **New query**
2. Open **`SUPABASE_SETUP.sql`** in the project root, copy the whole file,
   paste it in, click **Run**

That one file is the base schema plus migrations 002–011 in order. Every
statement is idempotent, so if you're unsure whether it ran, just run it
again.

You should see *"Success. No rows returned."* Check **Table Editor** —
you should now have `profiles`, `payments`, `project_leads`,
`project_lead_docs`, `invoices`, `audit_log`, `bookings`, `courses`,
`subscribers`, and the rest. They're all empty; step 5 fills them.

---

## Step 5 — Create the login accounts and demo data

This creates the four accounts **in Supabase Auth** (a `profiles` row on
its own can't log in), then loads the same demo snapshot the local
version has always had — courses, the payment ledger, project leads with
their documents, invoices, the audit log, bookings, subscribers.

Run this in a terminal, replacing `<SERVICE_KEY>` with your key:

```bash
curl -X POST https://mcps-consulting.vercel.app/api/admin/seed \
     -H "x-seed-token: <SERVICE_KEY>"
```

Or locally, with the dev server running:

```bash
npm run dev
curl -X POST http://localhost:3000/api/admin/seed -H "x-seed-token: <SERVICE_KEY>"
```

You'll get a JSON report listing what was inserted:

```json
{ "ok": true, "steps": [
  { "step": "auth users + profiles", "count": 4, "note": "4 created, 0 already existed" },
  { "step": "courses", "count": 8 },
  { "step": "payments", "count": 33 },
  { "step": "project leads", "count": 4 },
  … ] }
```

It's safe to run twice — rows are upserted and existing accounts are
reused, not duplicated.

**Why a URL and not a SQL file:** the accounts have to be created through
Supabase's Auth API, which SQL can't do. Doing it this way also means the
demo data comes from the same code the app already uses, so it can't
drift out of sync.

---

## Step 6 — Check it worked

Sign in at <https://mcps-consulting.vercel.app/login>:

| Email | Password | Lands on |
|---|---|---|
| `admin@mcps.test` | `admin123` | `/admin` |
| `employee@mcps.test` | `employee123` | `/admin` |
| `accountant@mcps.test` | `accountant123` | `/finance` |
| `client@mcps.test` | `client123` | `/dashboard` |

Then confirm persistence — this is the thing that was broken:

1. Sign in as the accountant
2. The amber **"Demo mode — changes won't stick"** banner should be **gone**
3. Open a project lead → **Encode new invoice** → raise one
4. **Reload the page.** The invoice is still there
5. **Activity Log** → the `Invoice raised` entry is there too

If all five hold, you're done.

---

## Troubleshooting

**Login fails with `Failed to fetch`**
The browser could not reach the Supabase host at all — this is a network-level
failure, not a wrong password. When the env vars are set, the login form calls
Supabase directly (`components/auth/AuthForm.tsx`), so the message is the raw
`fetch` error passed straight through.

Check the host resolves:

```bash
nslookup mmngskjjhkazythzwnsy.supabase.co
```

**`Non-existent domain` (NXDOMAIN) means the project is not running — but it
does *not* tell you whether it is paused or deleted.** A paused project has its
subdomain deprovisioned along with its compute, so it looks identical to a
deleted one from the outside. **The dashboard is the only authority.** Check
there before concluding anything: almost always it is paused, and **Restore**
fixes it with no new project, no re-seeding, and no config change — the ref,
URL, and both keys all survive a pause.

Once you hit Restore, expect this sequence over a few minutes:

| What you see | What it means |
|---|---|
| NXDOMAIN | still paused, or DNS hasn't propagated yet |
| Resolves, then `502 Bad Gateway` | edge is up, Postgres/GoTrue still starting — wait |
| `401` on `/auth/v1/health` without a key | auth server is healthy; you're done |

**Keeping it from happening again:** free-tier projects pause after ~7 days of
no queries. If the site has to be live for a demo or a defence, open it a day or
two beforehand — a restore is not instant, and you don't want to be doing it
with an audience.

**Banner still showing / still says demo mode**
`SUPABASE_SERVICE_ROLE_KEY` isn't set, or you didn't redeploy after adding
it. The app treats Supabase as unconfigured unless *both* the URL and the
service key are present.

**Seeder returns `Bad or missing x-seed-token`**
The header value must match `SUPABASE_SERVICE_ROLE_KEY` exactly — no
quotes, no trailing newline.

**Seeder returns 207 with errors**
Partial success. The `errors` array names the step that failed. Almost
always it means step 4 didn't finish — re-run `SUPABASE_SETUP.sql`, then
run the seeder again.

**`Could not find the table 'public.<x>'`**
Step 4 hasn't run against this project. Check you're in the right
Supabase project.

**Login fails with correct credentials**
The accounts live in Supabase Auth now, so step 5 must have run. Check
**Authentication → Users** in the dashboard — you should see four.

**I want to start over**
In the SQL editor:
`drop schema public cascade; create schema public;`
then delete the users under **Authentication → Users**, and redo steps 4–5.
This erases everything.
