# Roadmap — MCPS Consulting platform

What's shipped, what's queued, and exactly what each remaining item needs.

---

## ✅ Shipped (live on the site)

- Public site: Home (with Coach Tina portrait area), About (Core Values, Milestones placeholder), Services, Portfolio, Newsletter, Schedule, Contact, Learning Hub
- Booking flow with availability, conflict prevention, persistence
- Newsletter subscribe + contact form (real persistence)
- Course detail pages with curriculum + free/premium tier logic
- Auth pages (Supabase) + dashboard skeleton
- Clairéa AI guide (rule-based, grounded in current site state)
- "Just posted" badge on newsletter posts ≤30 days old (gold accent)
- Beige palette + Plus Jakarta + Caveat + Fraunces variable axes
- Vercel-safe data layer (file-store local, in-memory on Vercel, Supabase when env set)

---

## 🔧 Queued — UI shells exist, real backends pending

These features have **schema and (most) routes ready** in `lib/db/migrations/002_admin_features.sql`. Once that migration runs in Supabase, the only remaining work is the admin/customer UI for each.

### 1. Booking confirmations + status updates + rescheduling

**Schema in place**: ✅ `bookings.status` (pending → confirmed | rejected | cancelled | completed), `rescheduled_from`, `rejection_reason`. Trigger auto-creates a notification row when status changes.

**Still needed**:
- Admin dashboard page at `/admin/bookings` with a status pill picker per booking
- "Reject with reason" button — writes to `rejection_reason` and flips status
- "Reschedule" action — creates a new booking with `rescheduled_from = old.id`, cancels the old one
- Customer-facing booking history on `/dashboard`: shows status pill, link to meeting, "request reschedule" button

**~ 1 evening of work** once migration runs.

### 2. Reminder for next session

**Schema in place**: ✅ `notifications` table with `kind = 'booking_reminder'`.

**Still needed**:
- A scheduled job (Vercel Cron) that runs daily at 8am PHT and inserts reminder notifications for all bookings happening in the next 24h
- Email sender (Resend or Postmark — both have free tiers): on insert into `notifications`, fire an email to the user

**~ 2 hours** once you have a Resend API key.

### 3. Meeting links (Gmeet / Zoom)

**Schema in place**: ✅ `bookings.meeting_link` + `meeting_provider`.

**Still needed**:
- Admin booking view shows a text input per booking — paste the Gmeet/Zoom link, save
- Customer dashboard surfaces the link 24h before the meeting (and 30min before, big "Join meeting" button)
- Optional later: auto-create a Google Meet link via Google Calendar API. Until then, manual paste is fine

**~ 3 hours** for the manual flow. The Google Meet automation is a week of OAuth dance.

### 4. Contracts shared with customer

**Schema in place**: ✅ `contracts` table with `user_id`/`email`, `storage_path`, `signed_at`, RLS so customers only see their own.

**Still needed**:
- Admin upload UI: pick a customer, drop a PDF/PPT into Supabase Storage, optional message, optional `signed_at` later
- Customer dashboard: "Documents" section that lists their contracts with a download button. Acknowledge/sign button → sets `signed_at`

**~ 1 evening** once Supabase Storage bucket exists.

### 5. Sales — initial down payment + payment records

**Schema in place**: ✅ `payments` table (centavo precision, status enum, payment_method enum, external_ref for processor IDs).

**Still needed**:
- Admin "Record payment" button on a booking/project → manually log a payment row with method = gcash/paymaya/bank_transfer
- Customer dashboard: show their payment history as a list
- Admin sales view: total per month, by method, status breakdown
- Real PayMongo / Xendit integration (later, when scale demands automation): hosted checkout URL, webhook listener that flips status to `completed`

**Manual logging UI: ~ 1 evening.** Real PayMongo: 1–2 days.

### 6. Customer rejection workflow

**Schema in place**: ✅ `bookings.status = 'rejected'`, `rejection_reason`, trigger fires `booking_rejected` notification.

**Still needed**:
- Admin "Reject booking" modal: dropdown of canonical reasons + free-text — writes to `rejection_reason`
- Customer dashboard: rejected bookings shown with the reason and a "Try again" button that prefills the schedule form

**~ 2 hours.**

---

## 🌱 Next-up (post-Wave-2)

- **Email transport** (Resend) — wire `notifications.delivered_email_at` so each in-app notification also sends an email
- **Real PayMongo checkout** for premium courses
- **Admin role + protected `/admin/*` routes** behind `profiles.role = 'admin'` + middleware
- **Real LLM behind Clairéa** — Anthropic key in env; the route handler swap is one file (`app/api/clairea/route.ts`)

---

## 🚦 To run the new schema in Supabase

When you're ready to move from the file/memory store to real persistence:

1. https://supabase.com/dashboard → your project → **SQL Editor → New query**
2. Paste the entire contents of `lib/db/schema.sql`. Run.
3. Paste the entire contents of `lib/db/migrations/002_admin_features.sql`. Run.
4. Add the keys to `.env.local` (and the same keys in Vercel → Settings → Environment Variables):
   ```
   NEXT_PUBLIC_SUPABASE_URL=...
   NEXT_PUBLIC_SUPABASE_ANON_KEY=...
   SUPABASE_SERVICE_ROLE_KEY=...
   ```
5. Redeploy. The whole site silently switches from in-memory to Postgres.
