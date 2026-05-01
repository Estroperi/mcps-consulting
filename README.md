# MCPS Consulting — Web Platform

A unified web platform for MCPS Consulting: public site, Learning Hub, scheduling, newsletter, and Clairéa (the AI guide) — built per the project documentation (`MCPS CONSULTING_IT244-MNTSDEV.docx.pdf`).

Stack: **Next.js 14 (App Router) · TypeScript · Tailwind · Framer Motion · Supabase (free → upgradeable)**.

---

## Run it locally (60 seconds)

```bash
npm install
npm run dev
```

Open <http://localhost:3000>. **Everything is functional out of the box** — booking, newsletter signup, contact form, course enrollment (after sign-in), Clairéa, and inter-page navigation. Persistence uses a local JSON file at `.data/store.json` until you connect Supabase.

---

## Pages

| URL | What's there |
|---|---|
| `/` | Hero, services preview, approach, featured masterclass, testimonials, newsletter signup |
| `/about` | Coach Tina bio, credentials, values, team, milestones |
| `/services` | Six service deep-dives, 5-step engagement process |
| `/portfolio` | Engagement stats, client marquee, case study cards |
| `/learning-hub` | Course catalog with AI-powered search, category filters, free/premium toggle |
| `/learning-hub/[id]` | Course detail: hero, curriculum, instructor, enroll button (real flow) |
| `/newsletter` | Filterable post feed with featured hero card |
| `/newsletter/[slug]` | Article reader |
| `/schedule` | Google-Calendar-style month grid + 30-min slot picker + booking form |
| `/contact` | Contact form (reason chips + persistence) |
| `/login`, `/register` | Supabase auth pages (email + password, magic link) |
| `/dashboard` | Signed-in client portal (real once Supabase is connected) |
| `/privacy`, `/terms` | Legal pages |
| Floating, every page | **Clairéa** — your AI guide |

---

## What's already wired (no Supabase needed)

* **Scheduling** — picks date, fetches taken slots, books, prevents conflicts. Try booking the same slot twice — second attempt returns 409.
* **Newsletter subscribe** — persists, dedupes, returns "already on the list" message on repeat.
* **Contact form** — persists, validates with Zod.
* **Clairéa** — rule-based engine grounded in `data/courses.ts` and `data/newsletter.ts`. Recommends real courses/posts by name.
* **Course enrollment** — protected by auth: returns redirect to `/login?next=…` until signed in.

All POST endpoints validate input with Zod. The data layer (`lib/db/store.ts`) is a single abstraction — Supabase when configured, file-backed JSON otherwise.

---

## Connect Supabase (when ready)

The app upgrades automatically once env vars are set — no code changes needed.

1. **Create a Supabase project** at <https://supabase.com> (free tier: 500 MB Postgres, 1 GB storage, 50k MAU auth — covers MCPS for the first year).

2. **Run the schema**: Project → SQL Editor → paste the entire contents of `lib/db/schema.sql` → Run. Idempotent, safe to re-run.

3. **Copy keys** from Project Settings → API into `.env.local` (use `.env.example` as a template):

   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
   SUPABASE_SERVICE_ROLE_KEY=eyJ...
   ```

4. **Restart** the dev server. From now on, all writes go to Supabase Postgres. The local `.data/` file becomes unused.

### What the schema gives you

* `auth.users` (managed by Supabase Auth)
* `profiles` — extends users with role (`client` / `admin` / `employee`)
* `subscribers` — newsletter list
* `bookings` — schedule (with unique constraint on `scheduled_at` so conflicts are enforced at the DB)
* `contact_requests` — incoming inquiries
* `leads`, `projects`, `documents` — internal CRM (staff-only via RLS)
* `courses`, `enrollments` — Learning Hub catalog and per-user enrollment
* `posts` — newsletter articles
* RLS policies wired so clients only see their own bookings/enrollments and staff see everything.

### Upgrade path

* **Free → Pro ($25/mo)**: 8 GB Postgres, 100 GB storage, daily backups. Recommended once revenue from premium courses or active client projects justifies it.
* **Pro → Team ($599/mo)**: when MCPS scales past a few hundred concurrent users or needs SOC2 reports.

---

## Optional: enable the LLM behind Clairéa

Today Clairéa runs a deterministic rule engine that's grounded in the current site state (courses, posts, FAQ knowledge). She already gives nuanced answers, recommends real courses by name, and can find the latest article.

To upgrade to a managed LLM:

1. Add an API key to `.env.local`:

   ```env
   ANTHROPIC_API_KEY=sk-ant-...
   ```

2. Edit `app/api/clairea/route.ts` — call the Anthropic Messages API and pass:
   * the user message
   * `composeReply(message)` from `lib/clairea/engine.ts` as grounding context
   * the conversation history (already received in the request body)
3. Have the model **rephrase** the rule answer rather than invent links. Always keep the rule recommendations attached so navigation stays accurate.

The widget UI doesn't need to change.

---

## Project structure

```
app/                                # Next.js App Router pages + API routes
  api/
    auth/{callback,signout}/        # Supabase auth helpers
    clairea/                        # Clairéa endpoint
    contact/                        # Contact form persistence
    learning/enroll/                # Course enrollment (auth-gated)
    newsletter/subscribe/           # Newsletter persistence
    schedule/{book,availability}/   # Booking + taken slots
  about, services, portfolio,
  learning-hub/[id], newsletter/[slug],
  schedule, contact, dashboard,
  login, register, privacy, terms

components/
  layout/      # Header, AuthMenu, Footer, PageHero
  ui/          # Reveal, Marquee, MagneticButton, SectionHeading
  home/        # Hero, ServicesPreview, Approach, FeaturedCourse, Testimonials, NewsletterCTA
  learning/    # CourseCard, CourseFilters, CourseGrid, EnrollButton
  newsletter/  # PostList
  schedule/    # Calendar, TimeSlots, BookingForm
  auth/        # AuthShell, AuthForm
  clairea/     # ClaireaWidget
  icons/       # Custom hand-built SVG icon set

data/          # Static seed content (services, courses, posts, etc.)
lib/
  clairea/     # knowledge.ts (training corpus) + engine.ts (intent matcher)
  db/          # store.ts (Supabase ↔ file fallback) + schema.sql
  supabase/    # browser.ts + server.ts clients
  site.ts      # nav config, brand strings
  utils.ts     # cn(), formatDate(), formatCompact(), slugify()
```

---

## Modular by design

* All static content (services, courses, posts, testimonials, portfolio) lives in `data/*.ts`. Swap any one for a Supabase fetch without touching pages.
* Every page is composed of small named section components — no monolith files.
* Clairéa's training corpus is editable in `lib/clairea/knowledge.ts` without touching the UI.
* The data store is one abstraction (`lib/db/store.ts`) — switching backends is one config change.
* Custom icon set lives in `components/icons/Icon.tsx` — add new ones beside the existing 24×24 base.

---

## Scripts

```bash
npm run dev          # Local dev server
npm run build        # Production build
npm run start        # Run the production build
npm run lint         # ESLint
npm run type-check   # tsc --noEmit
```

---

## What's next (roadmap)

* **Stripe / GCash / PayMaya integration** for premium course checkout.
* **Email transactionals** (Resend or Postmark) for booking confirmations and newsletter sending.
* **CMS layer** for posts/courses so non-developers can publish without code edits.
* **LLM-backed Clairéa** (see "Optional" above).
* **Internal CRM dashboard** for staff — backed by the `leads` / `projects` / `documents` tables that already exist in the schema.

---

Built with care in Antipolo, Philippines · Argarin · Balbuena · Dela Cruz · Villarias · NU Fairview MNTSDEV
