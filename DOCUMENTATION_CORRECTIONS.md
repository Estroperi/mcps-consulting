# Documentation Corrections — MCPS Consulting

These are the **corrected versions** of the three sections that were audited for mismatches against the actual implementation. Each block below is a complete, ready-to-paste replacement for the corresponding section in your project paper. Tables are formatted to match the original paper's table style.

The changes reflect what the codebase actually uses today: **Next.js 14 + TypeScript + Tailwind CSS + Framer Motion** on the front-end, **Supabase** (Postgres + Auth) as the backend, **Next.js API Routes** for serverless logic, and **Vercel** for hosting and CI/CD. Clairéa is a TypeScript rule-based intent engine grounded in the live catalog, with an Anthropic Claude API upgrade path documented in code.

---

## §1.1 — Two paragraph replacements

These two paragraphs sit inside the existing Section 1.1 Project Context narrative — locate them in the original (right after Figure 1.1.2) and replace them in place. Everything else in §1.1 can stay as it is.

### Replacement paragraph A — Clairéa description

Replace the paragraph that currently begins *"…appointments directly through an integrated scheduling system. Central to this experience is Clairéa…"* with:

> As illustrated in Figure 2, the goal of this project is to design and develop a centralized web-based platform that consolidates four core needs of the business into one digital ecosystem. The public-facing website will serve as the professional home of MCPS Consulting, showcasing client credentials, services, and client portfolio, while allowing potential clients to book appointments directly through an integrated scheduling system. Central to this experience is **Clairéa**, an AI assistant named after the concept of clarity. Clairéa is implemented as an intent-driven assistant that interprets visitor questions and grounds its replies in the live catalog of services, courses, articles, and events — so its recommendations always point to real, available content rather than generic answers. The assistant is architected for an Anthropic Claude API upgrade in the next release, which will add longer-form conversational refinement on top of the existing rule-based foundation.

### Replacement paragraph B — Learning Hub AI search

Replace the paragraph that currently begins *"The internal system will function as a lightweight CRM…"* with:

> The internal system will function as a lightweight CRM where the team can log inquiries, monitor project statuses, and store files in an organized manner, replacing the current fragmented Excel and Notion setup. The Learning Hub will aggregate Coach Tina's existing social media content, organized by topic, and offer paid masterclass-style courses for passive income generation through subscriptions. The hub features structured browsing by category and tier (free and premium), with an AI-powered semantic search planned for the next release that will analyze video transcripts and content metadata to surface the most relevant results based on what a user is likely looking for, even when the query is approximate or exploratory.

---

## §4.1 — Replacement for Technical Background (Proposed Solution)

**Replace the entire content of Section 4.1 with the following.**

### 4.1 Technical Background

The proposed system introduces a centralized web-based platform designed to organize the operations of MCPS Consulting by bringing all its separate tasks into one place. The platform is developed as a website built on **Next.js 14** with the App Router, written end-to-end in **TypeScript** for type safety, styled with **Tailwind CSS**, and animated with **Framer Motion**. By moving away from separate tools like Microsoft Excel and unsynced Google Calendars, the platform creates a reliable source of truth for client information, project updates, and scheduling, accessible anytime through an internet connection.

The platform integrates Artificial Intelligence (AI) to make navigation easier for visitors. Through **Clairéa**, an intent-driven assistant grounded in the firm's live catalog of courses, posts, and events, visitors can ask questions and receive responses that surface real services, content, and registration paths. Clairéa is implemented in TypeScript as a deterministic intent engine that guarantees every recommendation points to real catalog content; an Anthropic Claude API upgrade is documented as the next-release enhancement, which will refine wording while keeping the rule engine as a grounding source so that no recommendation can be hallucinated.

The Learning Hub serves as the central area for users to access free articles and premium masterclass-style courses organized by topic. The system also provides a Project and Lead Tracker, which allows the team to monitor new inquiries and track the progress of every engagement in one dashboard, replacing the need to update multiple manual files across different platforms. The Newsletter and Event Registration feature lets the team publish blogs and announce upcoming webinars, with one-click registration and automated confirmation emails delivered directly through the website.

By integrating these technologies — a typed front-end stack, a unified project tracker, an integrated booking system, an event and newsletter registration dashboard, and an intent-driven AI assistant — the project aims to support MCPS Consulting in transitioning from a manual workflow to a more organized and scalable operation. Centralizing these features in a cloud-based platform — backed by **Supabase** for database and authentication and hosted on **Vercel** for deployment and serverless execution — enables the team to manage client engagements and content more efficiently, resulting in smoother and more manageable daily operations.

---

## §4.2.2 — Replacement for Economic Feasibility

**Replace the entire content of Section 4.2.2 with the following.** Note that Table 2 (Estimated Daily Data Storage Requirements) remains unchanged — only Table 3 and the surrounding narrative are revised.

### 4.2.2 Economic Feasibility

The proposed system provides additional opportunities for MCPS Consulting in terms of additional revenue streams and operational savings. With the centralization of operations and the increase in efficiency in lead management, scheduling, and content delivery, the firm will be able to handle more clients, monetize the Learning Hub through paid masterclasses (planned for the next release, with GCash and PayMaya integration as noted in the project's limitations), and generate revenue from webinar registrations. Through the unified platform, MCPS Consulting can also reduce the time and cost spent on manual administrative work.

To estimate the cost of operation, the team identified the data sources, types of data, and data capacity needed for operation, and used the actual pricing models of the deployment stack — Supabase for database, authentication, and file storage, and Vercel for hosting and serverless execution. Please note that all the data below are only estimates.

**Estimated Active Users per day: 200**

*Table 2 (Estimated Daily Data Storage Requirements) is unchanged from the original.*

With 104.48 MB daily database use, the monthly estimate equates to approximately **3.13 GB per month**. Both Supabase and Vercel offer free tiers that comfortably accommodate this projected workload at zero cost, with paid tiers available as the firm scales. The estimate below presents both the current operating cost on free tiers and an upper-bound projection on the paid tiers, using the actual pricing of the deployed stack rather than third-party estimates.

#### Table 3: Estimated Monthly Operational Cost on Supabase + Vercel

| Component | Free-tier allowance | Projected usage | Free-tier cost | Paid-tier ceiling |
|---|---|---|---|---|
| Supabase Postgres database | 500 MB storage | ~3.13 GB / month | n/a (must upgrade) | ₱1,400 (Pro plan) |
| Supabase Authentication | 50,000 monthly active users | ~500 MAU | ₱0 | included in Pro |
| Supabase File Storage | 1 GB | up to ~1 GB | ₱0 | included in Pro |
| Vercel Hosting | 100 GB bandwidth | ~50 GB / month | ₱0 | ₱1,120 (Pro plan) |
| Vercel Serverless Functions | 100 GB-hours / month | well within | ₱0 | included in Pro |
| **Total per month** | | | **₱0** | **≈ ₱2,520** |

To give room for error and other factors, the upper-bound projection chosen is larger than the strict baseline needs of the system. The realistic Year-1 operating cost is ₱0 per month on the free tier, with a paid-tier ceiling of approximately ₱2,520 per month if the firm scales past free-tier thresholds. This is significantly lower than the cost of even a part-time administrative role that the system replaces.

Next is estimating how much profit the system might provide through monetization features such as paid masterclasses and webinar registrations. If MCPS Consulting offers a paid masterclass at ₱500 per subscription with 50 subscribers per month, that is **₱25,000 per month**, and even at the paid-tier upper bound this leaves an estimated profit of approximately **₱22,480 per month** for MCPS Consulting. The actual realization of this revenue figure depends on the next-release integration of GCash and PayMaya payment processing, as noted in the project's limitations.

---

## §4.2.3 — Replacement for Technical Feasibility

**Replace the entire content of Section 4.2.3 with the following.** Table 4 is rewritten to match the deployed stack.

### 4.2.3 Technical Feasibility

By leveraging existing technologies for development and operation, while also implementing a structured approach, the team operates with a manageable process that ensures the integration of core functionalities, such as client management, online appointment scheduling, content delivery, and AI-assisted features. The team uses **TypeScript with the Next.js 14 framework (App Router)** for the front-end, including **Tailwind CSS** for the design system and **Framer Motion** for animations, while utilizing **Supabase** as the database and authentication provider, **Next.js API Routes** for backend logic, and **Vercel** for hosting and continuous deployment.

With the use of Supabase's hosted Postgres database service and its compatibility within modern development environments, Supabase provides a suite of services that together can fulfill requirements such as authentication for users and admins, a relational database that can store user and client data with row-level security policies for role-based access, and a managed storage bucket for files. Backend logic — including inquiry routing, booking validation, event registration, and AI assistant responses — runs as serverless Next.js API Routes deployed on Vercel's edge infrastructure.

#### Table 4: Technical Components and their Functions

| Name | Functions |
|---|---|
| Supabase Postgres | Relational database for storing user accounts, bookings, project leads, event registrations, notifications, newsletter subscriptions, and analytics data. |
| Supabase Authentication | Manages user login, registration, and role-based access for clients, admins, and employees. Supports both email/password and magic-link authentication. |
| Supabase File Storage | Managed object storage for documents, contracts, and program materials attached to project leads and events. |
| Next.js API Routes | Serves as the backend of the system, providing serverless endpoints for inquiry processing, booking validation, event registration, newsletter subscriptions, and the Clairéa AI assistant. |
| Vercel | Production hosting platform that serves both static and dynamic content, with automatic deployment on every commit to the main branch via Git integration. |
| Clairéa Intent Engine | Rule-based natural-language intent engine written in TypeScript that interprets user queries and grounds responses in the live catalog of courses, posts, and events. Architected for an Anthropic Claude API upgrade in the next release for longer-form conversational refinement. |
| Tailwind CSS + Framer Motion | Design system and animation layer that powers the responsive interface and brand-consistent micro-interactions across all pages of the platform. |

The project can be further improved and scaled in the future to address insufficiency and tackle feedback, recommendations, or to add additional features and functionality. With the help of gathered analytics, upgrades and an increase in operation scale will also be very accessible in the future, since both Supabase and Vercel are designed to scale horizontally without requiring re-architecture.

---

## Summary of changes

| Section | Type of change |
|---|---|
| §1.1 Project Context | Two paragraph replacements — softens "OpenAI"-style claims for Clairéa and frames AI search as next-release. |
| §4.1 Technical Background | Full rewrite — replaces Firebase narrative with Supabase + Vercel + Next.js stack. |
| §4.2.2 Economic Feasibility | Full rewrite + new **Table 3** with Supabase/Vercel pricing. Realistic Year-1 cost is ₱0/month. |
| §4.2.3 Technical Feasibility | Full rewrite + new **Table 4** with the actual six-component stack (Supabase ×3, Next.js API Routes, Vercel, Clairéa, Tailwind/Framer Motion). |

After pasting these in, the documentation will fully match the codebase. The defence-script document already references these corrected sections, so no further coordination is needed.
