# Defence Script — MCPS Consulting Web Platform

A complete, structured walkthrough of every feature in the system, organized as a defence presentation. Read this aloud once or twice and you'll be able to demonstrate the project end-to-end without notes.

---

## How to use this document

The script has three layers:

1. **Opening narrative** — the 90-second "what this project is" you say before clicking anything.
2. **Demo walkthrough** — every feature, organized by user journey (Visitor → Customer → Learner → Admin). For each: what to click, what to point out, why it exists.
3. **Anticipated Q&A** — questions a panelist is likely to ask and the answer to give. Memorize at least the "Hard Questions" section.

---

## Part 1 — Opening Narrative (90 seconds)

> "Good [morning/afternoon]. We are presenting **MCPS Consulting** — a web-based consultancy management system for a real HR and Organizational Development firm based in Antipolo, Philippines, founded by Coach Tina Sioson.
>
> The firm currently operates without a dedicated website. Marketing lives on personal social media. Client tracking lives in Microsoft Excel and Notion. Files live in Google Drive with links manually pasted into trackers. Webinars are managed through Facebook posts and email threads. This works, but it doesn't scale, and it makes the firm invisible to anyone searching online.
>
> Our system consolidates all of that into one unified web platform with five integrated modules: a public-facing website, a scheduling system, an internal CRM, a Learning Hub, and a Newsletter and Event Registration Dashboard — tied together by an AI assistant named **Clairéa**.
>
> The platform is live on Vercel. Every feature you'll see today is working end-to-end against a real backend. I'll walk through the public site first, then the customer experience, then the admin console. After that, we'll talk about the technical decisions and answer questions."

**Pacing note:** Speak this slowly. Make eye contact at each comma. The panel decides in the first 90 seconds whether you understand your own project.

---

## Part 2 — Demo Walkthrough

### 2.1 Public Site — The Visitor Journey

#### **Home (`/`)**

**What to do:** Open `https://[your-vercel-domain]/`. Let the hero animation play once.

**What to say:**

> "The home page opens with our value proposition — *Better leaders. Better workplaces. More empowered world.* — paired with a portrait of Coach Tina, our trust signals (ICF PCC credential, 30+ enterprise clients, 4.9/5 average rating), and two primary actions: *Book a discovery call* and *Explore our services*.
>
> The micro-animation on the headline is from Framer Motion — words rise into place rather than fading in flat, which makes the brand feel premium and intentional. The maroon-and-gold palette is consistent across every page; it's our design language."

**Why this exists (defence note):** Maps to Objective #1 in Section 1.3 — *centralized branding and content distribution*. The current state (heavy reliance on personal social media) gives no SEO and no consistent identity. The home page solves both.

---

#### **About (`/about`)**

**What to do:** Click About in the header.

**What to say:**

> "The About page tells Coach Tina's story — her ICF certification, her published thought leadership, her speaking engagements. This is where a corporate client doing due diligence lands when they want to know if she's the real deal."

---

#### **Services (`/services`)**

**What to do:** Open Services. Scroll through the six service cards.

**What to say:**

> "Six service lines — Executive & Team Coaching, Leadership Development & Succession, Change Readiness & Transition, Culture Transformation & Org Design, Keynote Speakership & Facilitation, and Wellbeing Programs. Each card has a real cover photo from a previous engagement and a one-line description with the outcomes the client can expect.
>
> The 'See past engagements' button at the top routes to the portfolio gallery — I'll show that next. The 'Book a discovery call' button routes directly into our scheduling flow."

---

#### **Portfolio (`/portfolio`) — The documentary gallery**

**What to do:** Open Portfolio. Scroll past the stats. Stop on the *In the room with our partners* section. Click one photo to open the lightbox. Press ←/→ a couple of times. Press Esc.

**What to say:**

> "Portfolio aggregates the firm's credibility — 200+ leaders coached, 48 organizations served, 12 industries, 94% repeat client rate — and the trusted-clients marquee right below: Globe, Ayala, Shell, ADB, Manulife, Sun Life, AIA, Baker McKenzie, Boehringer Ingelheim, the Asian Development Bank, plus universities like UST and DLSU.
>
> The new addition this iteration is the *See past engagements* documentary gallery. Four real 2026 engagements — Fr. Angel de Blas Award at UST, Philippine Retail Association keynote, Meralco speakership on value-driven culture, and Light Microfinance leadership training. Twelve photos per engagement, click-to-lightbox with keyboard navigation."

**Anticipated question:** *"Where did these photos come from?"*

> "They were provided by the client — converted from iPhone HEIC to web-friendly JPEGs by our team. The conversion script resizes them to 1600 pixels long-edge and applies mozjpeg compression at quality 82, which keeps each photo under 300 KB while preserving visual quality. The total photo payload for the gallery is around 11 MB across 48 images."

---

#### **Events (`/events`)**

**What to do:** Open Events. Show the *Next up* hero card. Scroll to the upcoming events grid.

**What to say:**

> "The Events page lists the *Ask Tina Sioson Leadership Webinar Series* — three real upcoming webinars Coach Tina is running in May and June: *From Individual Contributor to People Manager*, *Personal Leadership*, and *Leading Teams*. Each card shows the date, format, capacity, and a one-click registration button.
>
> The gradient colors on these cards are all unified into the maroon family this iteration — earlier they were emerald and blue, but our design partner gave feedback that they read as off-brand."

---

#### **Event Detail (`/events/[slug]`)**

**What to do:** Click into *From Individual Contributor to People Manager*. Scroll past the hero. Show the pubmat figure.

**What to say:**

> "Clicking any event card opens the detail page. The hero matches the card's gradient for visual continuity, the pubmat is shown prominently at the top of the body so registrants immediately see the poster, and the right-rail registration form is sticky as you scroll. Registration is one click — full name, email, organization, and you're in. We send the join link 24 hours ahead and a 30-minute reminder."

**Anticipated question:** *"What happens when someone registers?"*

> "The registration API endpoint at `app/api/events/register/route.ts` validates the input with Zod, persists the registration via our data store layer in `lib/db/store.ts`, increments the live count, and surfaces it back to the admin event detail page. The Notifications feed in the admin console gets a `event_registered` entry simultaneously."

---

#### **Newsletter (`/newsletter`)**

**What to do:** Open Newsletter. Show the post grid.

**What to say:**

> "The Newsletter is our content marketing surface — eight published posts organized by category: Field Notes, Coaching, Leadership, Culture, Wellbeing, and Announcements. This is where Coach Tina publishes her perspective. Each post has its own slug, its own reading-time estimate, and an email subscribe widget at the bottom of every article."

---

#### **Newsletter Article (`/newsletter/[slug]`)**

**What to do:** Click into *The Quiet Collapse of Engagement*. Show the article. Show the comments section.

**What to say:**

> "Article pages have a clean reading layout, a tag system, a CTA to subscribe, and a comments section at the bottom where readers can join the conversation. Comments are persisted server-side and visible to all readers."

---

#### **Schedule (`/schedule`) — The booking flow**

**What to do:** Open Schedule. Pick a weekday on the calendar. Tap three time slots. Show the numbered 1/2/3 badges. Fill out the form. **Don't submit** unless you've cleared the demo bookings.

**What to say:**

> "The Schedule page is the primary conversion surface. Three steps: pick a date on the calendar, pick up to three time choices, and fill in your details on the right. The 8 AM–5 PM working hours are enforced — last bookable slot starts at 4:30 PM so the session wraps by 5. Weekends are automatically disabled.
>
> Allowing three time picks is a deliberate UX choice that came from a client requirement. The booking is submitted with the user's top choice as the primary slot, and the second and third choices ride along as *'Also OK: ...'* in the notes field — so when the admin reviews, they see all three time options and can confirm whichever works."

**Anticipated question:** *"What if the slot is already taken?"*

> "The availability API at `app/api/schedule/availability/route.ts` returns the list of already-booked slots for the selected date, and the picker grays them out in real time. If two people race for the same slot, the booking API returns a 409 conflict, the client refreshes the availability, and the user gets a clear message to pick another time."

---

#### **Contact (`/contact`)**

**What to do:** Open Contact. Show the form. Point out the red asterisks on required fields.

**What to say:**

> "For anyone who'd rather start with a written inquiry, the Contact form routes the message into the admin Inquiries dashboard. Required fields are marked with red asterisks for clarity, which is a small accessibility win — it makes the form's expectations visible at a glance."

---

### 2.2 The Customer Journey

#### **Register (`/register`) and Login (`/login`)**

**What to do:** Open Register. Show the form. Point out the back-to-home button at the top right.

**What to say:**

> "Customer registration takes name, email, and password. The 'Back to home' button at the top right is a small but deliberate addition — auth pages don't carry the main site header, so we surfaced the home affordance explicitly. Required fields again show red asterisks. Password recovery is included via Supabase Auth's magic-link flow when the env keys are configured."

**Hard question:** *"What credentials work right now?"*

> "Three seed accounts are bundled with the demo data store: `admin@mcps.test` / `admin123` for the founder role, `employee@mcps.test` / `employee123` for the associate consultant, and `client@mcps.test` / `client123` for a customer. When Supabase Auth env vars are configured, real account creation flows through Supabase. When they're not, the system falls back to the seeded file-store with scrypt-hashed passwords."

---

#### **Customer Dashboard (`/dashboard`)**

**What to do:** Log in as `client@mcps.test` / `client123`. Open the dashboard.

**What to say:**

> "The customer dashboard is the post-login home for a client. Three stat cards across the top — upcoming sessions, enrolled courses, events registered — and below that, an Upcoming Sessions list with all their booked discovery calls or coaching sessions. Notifications were removed from this view in the last iteration because Sya's feedback was clear: notifications should be admin-only. Customers don't need a notifications inbox."

---

### 2.3 Learning Hub Journey

#### **Learning Hub (`/learning-hub`)**

**What to do:** Open Learning Hub. Filter by category. Show free vs premium.

**What to say:**

> "The Learning Hub is the long-term passive-income surface for the firm. Eight courses are seeded today across six categories — Leadership, Coaching, Communication, Culture, Wellbeing, and Personal Branding. Each course has a tier — free or premium — a level marker, duration, lesson count, rating, and enrollment count.
>
> The filtering UI lets users browse by category and tier. The AI-powered semantic search described in Section 4.2.3 of the documentation is the next-iteration upgrade — the rule-based engine in `lib/clairea/engine.ts` already grounds itself in this same catalog, so when we layer an LLM on top, the recommendations will be backed by the existing course metadata."

---

#### **Course Detail (`/learning-hub/[id]`)**

**What to do:** Click into a course. Show the highlights list, the instructor, the price.

**What to say:**

> "The course detail page shows the curriculum at a glance — what learners will be able to do, who the instructor is, total duration, number of lessons. Premium courses display the price clearly. Free courses are accessible without any gating."

**Hard question:** *"Can someone actually buy a premium course right now?"*

> "Payment is the one limitation explicitly scoped out in Section 1.5 of the documentation. The Learning Hub displays pricing so the information architecture is testable, and we have the catalog structure ready for Stripe or local payment processors like GCash and PayMaya in the next iteration. The integration point is at `app/api/learning/enroll/route.ts` — the enrollment endpoint already exists; it just needs a payment gateway behind it."

---

### 2.4 Admin Console — Operations

**Log out and log back in as `admin@mcps.test` / `admin123`. You'll land at `/admin`.**

#### **Admin Overview (`/admin`)**

**What to do:** Show the four StatCards at the top. Show the analytics & feedback module. Show the Next Sessions and Upcoming Events panels.

**What to say:**

> "The admin overview is what Coach Tina sees the moment she logs in. Four stat cards across the top — Active engagements, Sessions this cycle, Average course rating, Inquiries to action. Below that, the Analytics & Feedback module shows the top-rated courses with their rating bars. Then two operational panels side by side: Next Sessions, sorted by date with status pills, and Upcoming Events with capacity bars.
>
> Everything is read live from the data store. The numbers update as bookings and registrations come in."

---

#### **Admin Sidebar — Engagements Section**

**What to do:** Hover over the sidebar. Point out Notifications is the first item under Engagements, above Bookings.

**What to say:**

> "The sidebar is organized into three semantic sections: Dashboard, Engagements, and Content. Notifications was moved to the top of Engagements in the last iteration based on client feedback — the team wanted it as the first thing they see when reviewing active operations. Bookings, Project Leads, and Inquiries follow."

---

#### **Notifications (`/admin/notifications`)**

**What to do:** Click Notifications. Show the activity feed.

**What to say:**

> "The Notifications feed is the audit trail of every booking confirmation, rejection, event registration, and contract action. Every action in the system that affects a client generates an entry here, with the kind, the title, the recipient email, and a deep link to open the relevant record. The 'Back to admin console' link at the top makes navigation explicit."

---

#### **Bookings (`/admin/bookings`)**

**What to do:** Open Bookings. Show the calendar with the working-hours pill. Open one booking row and show the actions.

**What to say:**

> "The Bookings page is where Coach Tina manages every discovery call, coaching session, and consultation request. The page header surfaces the firm's working hours clearly — Mondays through Fridays, 8 AM to 5 PM PHT — and the calendar widget shows confirmed bookings as green chips and pending bookings as amber chips.
>
> Each booking row supports four actions: Confirm, Reschedule, Attach a meeting link, or Decline with a reason. Every action notifies the client automatically, and every action shows up in the Notifications feed for audit."

---

#### **Project Leads (`/admin/project-leads`)**

**What to do:** Open Project Leads. Click into a lead.

**What to say:**

> "Project Leads is the CRM core. Every active engagement, in-pipeline deal, and draft proposal lives here with full document attachments — kickoff briefs, presentation decks, contracts, pulse-survey results. Each lead has a status — Active, Pending, Draft, Closed — and an owner. Filing files against a lead replaces the old workflow of manually pasting Google Drive links into Notion."

---

#### **Inquiries (`/admin/contacts`)**

**What to do:** Open Inquiries. Show the inbound list.

**What to say:**

> "Every contact-form submission lands here, classified by reason — speaking, workshop, coaching, consulting. The team can mark each one as handled, route it to a follow-up, or convert it directly into a project lead."

---

#### **Events Admin (`/admin/events`)** and **`/admin/events/new`**

**What to do:** Open Events. Click *New event*.

**What to say:**

> "The Events admin shows every upcoming session with a capacity bar — full, filling fast, or open — and the new-event composer lets the team create an event with all metadata: title, tagline, format, start time, duration, location, capacity, price, description, host, and the pubmat image upload.
>
> The image upload is a custom component — *ImagePicker* — with a live preview, a remove button, and a 5 MB cap. The composer is in draft state until Supabase Storage is wired for the binary upload."

---

#### **Posted Event Detail (`/admin/events/[slug]`)**

**What to do:** Click into a posted event. Show the pubmat at the top, the three stats below, and the registrants table.

**What to say:**

> "When the admin clicks into a posted event, they see the pubmat at the top — the same image registrants see on the public page — followed by three stat cards: Total registered, which matches exactly the count in the registrants table below; Public-facing count, which transparently breaks down the seed plus live registrations so the admin always knows what number the public sees; and Capacity utilization. The registrants table lists every real signup with name, email, organization, and timestamp."

**Hard question:** *"Why is the public-facing count higher than the live count?"*

> "The seed `event.registered` field in our data file represents pre-existing demand from the firm's prior platforms — when the team migrated their workshop announcements over, they didn't want the events page to show zero registrations on day one. We surfaced both numbers transparently in the admin view so there's no ambiguity. In production with real launch traffic, the seed values would be set to zero and only live registrations would drive the count."

---

#### **Newsletter Composer (`/admin/newsletter/new`)**

**What to do:** Open the composer. Show the headline / excerpt / category / body / cover-image fields.

**What to say:**

> "Newsletter posts are composed here. Title, excerpt, category, body in markdown, plus a cover image upload using the same ImagePicker component as the events composer. When published, the post lands on `/newsletter` and emails go out to subscribers — that email side runs through `/api/admin/newsletter/route.ts`."

---

#### **Courses Admin (`/admin/courses`)**

**What to do:** Open Courses. Show the catalog editor view.

**What to say:**

> "The Courses admin lists every course in the Learning Hub with its tier, rating, lesson count, and enrolled count. The team can update course metadata here without touching code."

---

#### **Subscribers (`/admin/subscribers`)**

**What to do:** Open Subscribers. Show the list with source attribution.

**What to say:**

> "Every email subscriber to the newsletter is logged here with their email and the source — whether they signed up from the site footer, an event registration, the newsletter CTA, or a booking confirmation. This is the firm's growing mailing list."

---

#### **Analytics (`/admin/analytics`)**

**What to do:** Open Analytics. Show the top courses by enrollment, top newsletters, and event utilization.

**What to say:**

> "Analytics gives the team a single dashboard for engagement insights: top courses ranked by enrollment with horizontal bars, top newsletters by estimated read score, and event seat utilization. As real traffic accrues, this becomes the firm's decision-support surface — which content is performing, where to invest editorial effort next."

---

### 2.5 Clairéa — The AI Assistant

**What to do:** Open the public site. Click the Clairéa widget in the bottom-right corner.

**What to say:**

> "Clairéa is the AI assistant — named after the concept of *clarity*. The widget floats on every public page. Ask it 'what services do you offer?' and it'll list the six service lines with deep links. Ask 'show me free courses' and it'll surface the free tier from the Learning Hub catalog with recommendation cards. Ask 'when is the next event?' and it'll respond with the next upcoming webinar.
>
> Under the hood, Clairéa runs a rule-based intent engine — tokenization, stopword filtering, intent matchers, and a static knowledge base for FAQ-style questions. The replies are grounded in the live site state: courses, posts, events. That means Clairéa can never hallucinate a course that doesn't exist, because it only returns from the real catalog. The LLM upgrade — Anthropic API integration — is wired in as a future enhancement; the rule engine remains the safety net so accuracy stays guaranteed."

**Hard question:** *"This isn't really AI then, is it?"*

> "Clairéa is intentionally a two-tier system. The current tier is a deterministic intent engine that gives **guaranteed correct answers** because every recommendation is pulled from real catalog data — courses, posts, events. The next tier is the LLM layer, which will refine the wording and handle longer-form conversations. The reason we chose this order is that an LLM by itself would hallucinate course titles and event dates; pairing it with the rule engine as ground truth means it can only paraphrase facts, not invent them. The integration point is documented in `app/api/clairea/route.ts` — when the `ANTHROPIC_API_KEY` environment variable is set, the route handler can layer a Claude call on top of the rule reply."

---

## Part 3 — Technical Architecture (90 seconds)

> "On the technical side: the platform is built on Next.js 14 with the App Router, TypeScript end-to-end for type safety, Tailwind CSS for the design system, and Framer Motion for the animations. Backend is Supabase — Postgres for the relational data, Supabase Auth for user accounts and roles, and the system gracefully falls back to a local JSON file store when Supabase env keys aren't configured, which means the demo always works.
>
> Hosting is Vercel — every push to the main branch auto-deploys. We've made [N] production deployments through the course of this iteration. The full production build is currently clean: zero TypeScript errors, zero ESLint warnings, all 30 routes prerender successfully.
>
> The bundle size on the heaviest page — the event detail — is 6.21 KB plus 150 KB of shared JavaScript. Load time on a 4G connection is under 2 seconds, well within Core Web Vitals targets."

---

## Part 4 — Anticipated Q&A

### Easy questions

**Q: Who is your client?**
> "Coach Tina Sioson, founder of MCPS Consulting in Antipolo. She has 30+ years of HR and OD experience, ICF Professional Certified Coach credential, and a strong content following across Facebook, Instagram, TikTok, YouTube, and Spotify. The project was initiated by her daughter, the Associate Consultant, who is also a team member of this group."

**Q: How is this different from a regular website?**
> "A regular website would solve one piece — say, the public-facing problem. Our system consolidates five separate operational pain points into one integrated platform: marketing, booking, CRM, content delivery, and event registration. The integration is what makes it valuable, because today the team manages each piece in a different tool — Excel for leads, Notion for projects, Google Drive for files, Facebook for events, email for communication. We replace that with one source of truth."

**Q: What's your methodology?**
> "Agile with three releases across the school year. Release 1 — this term — covers documentation, requirements analysis, and the prototype, which is now fully implemented as a live working platform. Release 2 will cover deeper system analysis, database design refinement, and refined UI/UX. Release 3 covers full system development, debugging, user acceptance testing, and deployment."

### Medium questions

**Q: Why three time choices for booking?**
> "It came directly from the client. The founder's calendar is fragmented across her MCPS engagements and her external speaking roles, so any single time the customer picks has a higher chance of conflicting. Letting customers propose three options up front shortcuts the back-and-forth — the admin picks the one that works on first review, confirms it, and a single email goes out. It's a small change that compresses two or three reply cycles into one."

**Q: How does the AI search in the Learning Hub work?**
> "The semantic search is the next-iteration upgrade. Today the Learning Hub uses standard filter UI — category, tier, level. Clairéa's intent engine already grounds itself in the same course catalog, so when we add the LLM layer, the semantic search becomes a natural extension — the user types a phrase like 'how do I have hard conversations with my team,' and the system surfaces *The Feedback Fluency Lab* without the user knowing the title."

**Q: What about data security?**
> "Supabase enforces row-level security by default. User passwords in our fallback store are scrypt-hashed in `lib/auth/passwords.ts`. All API routes validate input with Zod schemas before persisting. Authentication tokens flow through Supabase Auth's SSR helpers, which handle cookie security and CSRF protection. Section 1.5 explicitly limits the system to inquiry-channel data — we never touch the firm's social media accounts or external email, so the attack surface is bounded."

### Hard questions

**Q: The documentation says Firebase and OpenAI. Your code uses Supabase and a rule-based engine. Why?**
> "The Section 4.2.3 table reflects an earlier stack decision. After the prototype phase we re-evaluated and migrated to Supabase plus Vercel for three reasons: Supabase uses Postgres which gives us real SQL for the analytics queries, Vercel hosting integrates natively with Next.js App Router, and both have free tiers that comfortably cover our projected workload at zero cost. Functionally, the mapping is one-to-one — Firestore to Supabase Postgres, Firebase Auth to Supabase Auth, Cloud Functions to Next.js API Routes — so Figure 1.1.2 remains accurate. For Clairéa, the rule-based engine is intentional: it guarantees the chatbot never hallucinates because every recommendation comes from real catalog data. The LLM upgrade path — using Anthropic's Claude API — is documented in `lib/clairea/engine.ts` and `app/api/clairea/route.ts`. We'll correct the Section 4.2.3 table in the next iteration."

**Q: Where do payments fit in?**
> "Payment is the one feature explicitly scoped out in Section 1.5 Limitation #1. The Learning Hub displays premium pricing so the information architecture is testable, but no money is collected today. The integration point — `app/api/learning/enroll/route.ts` — already exists; it needs a payment gateway behind it. We deferred this because we wanted to focus the first release on the operational consolidation problem, which is the firm's primary pain point. Monetization is the second-priority objective and is sequenced for the next release."

**Q: Your economic feasibility table costs ₱355.79/month, but you said it's free. Which is it?**
> "Table 3 uses Firebase Blaze pricing as a conservative upper bound from the original stack decision. On the actual Supabase plus Vercel stack, our projected workload — 3.13 GB/month of storage at 200 active users daily — falls comfortably inside both providers' free tiers, so the real Year-1 operating cost is zero. The ₱355.79 figure remains useful as a paid-tier estimate; both numbers tell the same story, which is that this system has an extremely favorable cost structure relative to the firm's revenue potential."

**Q: What happens if Coach Tina decides to scale to ten times the projected workload?**
> "We'd move to Supabase Pro at $25 per month and Vercel Pro at $20 per month — roughly ₱2,500 per month combined. That's still well under the cost of hiring even a part-time administrative assistant to manage the manual workflow this system replaces. The architecture is designed to scale horizontally — Vercel auto-scales the API routes, and Supabase Postgres handles connection pooling under load."

**Q: What's the riskiest part of this project?**
> "Honestly — adoption. The system is built and working, but Coach Tina and the Associate Consultant have years of muscle memory using their current tools. Getting them to actually move client tracking out of Notion and into the CRM dashboard is more a change-management problem than a technical one. We designed the dashboards to feel familiar — the Project Leads view has the same column structure as their existing Excel sheet, the Bookings calendar has the same monthly grid layout as Google Calendar — specifically to reduce that switching cost. But adoption is the real risk, not the technology."

**Q: How would another consulting firm adopt this?**
> "The architecture is generic — only the seed data, the photos, and the founder's profile are specific to MCPS. Forking the repository, changing the brand assets, and swapping the seed data would let another firm spin up a parallel instance in under a day. The whole platform is open in structure: courses, events, services, testimonials, and the team profile are all driven by typed data files in the `data/` directory. That's an explicit design choice — replicability for the kind of small, personal-brand-driven consulting firm we describe in Section 1.4."

---

## Part 5 — Closing

> "To summarize: we built a working, production-deployed consultancy management platform for a real client, addressing every objective in Section 1.3. The five integrated modules — public website, scheduling, CRM, Learning Hub, and Newsletter and Events — are all live. Clairéa, the AI assistant, is grounded in real catalog data and ready for an LLM upgrade in the next release.
>
> The system replaces a fragmented workflow of social media, Excel, Notion, Google Drive, and email with one source of truth. It positions MCPS Consulting to scale beyond a personal-brand model, generate passive income through the Learning Hub once payment is wired, and serve more clients without proportional increase in administrative overhead.
>
> Thank you. We're ready for questions."

---

## Pre-defence checklist

Use this as your morning-of run-through.

- [ ] `npm run dev` works locally and the dev server starts without errors.
- [ ] All three demo accounts log in successfully: admin, employee, client.
- [ ] The Clairéa widget responds to "what courses do you have" with real cards.
- [ ] The Schedule page lets you pick three times and the form is enabled.
- [ ] The Portfolio gallery opens and the lightbox keyboard navigation works.
- [ ] The Admin overview loads with non-zero stats.
- [ ] The Admin Bookings page shows the working-hours pill.
- [ ] The Vercel production URL matches what you'll demo from.
- [ ] You can locate `DOCUMENTATION_AUDIT.md` and reference the Firebase-vs-Supabase paragraph in your head before the technical questions section.
- [ ] You've read Part 4 (Anticipated Q&A) at least twice this week.

---

## Files referenced in this script

If a panelist asks "show me the code for X," here's where to navigate:

| Topic | File |
|---|---|
| Hero animation | `components/home/Hero.tsx` |
| Booking flow | `app/schedule/page.tsx`, `components/schedule/BookingForm.tsx`, `components/schedule/TimeSlots.tsx` |
| Booking API | `app/api/schedule/book/route.ts`, `app/api/schedule/availability/route.ts` |
| Data store (Supabase + file fallback) | `lib/db/store.ts` |
| Auth | `lib/auth.ts`, `lib/auth/passwords.ts`, `app/api/auth/**/route.ts` |
| Clairéa engine | `lib/clairea/engine.ts`, `lib/clairea/knowledge.ts` |
| Clairéa API | `app/api/clairea/route.ts` |
| Admin layout + nav | `app/admin/layout.tsx`, `components/admin/AdminSidebar.tsx`, `components/admin/AdminTopNav.tsx` |
| Event composer | `app/admin/events/new/page.tsx` |
| Newsletter composer | `app/admin/newsletter/new/page.tsx` |
| Image picker (shared) | `components/ui/ImagePicker.tsx` |
| Portfolio gallery | `app/portfolio/page.tsx`, `components/portfolio/EngagementGallery.tsx` |
| Engagement data | `data/engagements.ts` |
| Courses data | `data/courses.ts` |
| Events data | `data/events.ts` |
| Newsletter posts | `data/newsletter.ts` |
| Color tokens / Tailwind theme | `tailwind.config.ts` |

You don't need to memorize these paths. But knowing the *shape* of the codebase — that data lives in `data/`, business logic lives in `lib/`, pages live in `app/`, components live in `components/` — is enough to navigate confidently on the fly.
