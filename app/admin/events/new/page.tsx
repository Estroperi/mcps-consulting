import type { Metadata } from "next";
import Link from "next/link";
import { Reveal } from "@/components/ui/Reveal";
import { IconChevronLeft, IconSparkle } from "@/components/icons/Icon";

export const metadata: Metadata = { title: "Admin · New event" };

/**
 * Until events are migrated from the seed `data/events.ts` to the
 * Supabase `events` table (Wave 3), this page documents the exact
 * shape required and shows how to add one. Once the table is live we
 * swap this for a real form that posts to `/api/admin/events`.
 */
export default function NewEventPage() {
  return (
    <>
      <Reveal>
        <Link
          href="/admin/events"
          className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.22em] text-maroon-800 transition hover:text-maroon-700"
        >
          <IconChevronLeft className="h-4 w-4" />
          Back to events
        </Link>

        <h1 className="mt-6 font-display text-display-md text-ink-900">
          New event.
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-ink-400">
          Right now events are seeded from <code>data/events.ts</code> so the
          academic deliverable can ship without Supabase. Add an entry there
          and it shows up here, on <code>/events</code>, and in Clairéa&rsquo;s
          recommendations automatically.
        </p>
      </Reveal>

      <Reveal>
        <div className="mt-10 rounded-3xl border-2 border-dashed border-maroon-700/25 bg-bone-50/60 p-8 md:p-10">
          <p className="font-script text-3xl text-maroon-700/80 -rotate-2">
            <IconSparkle className="mr-1 inline-block h-5 w-5 text-gold-500" />
            shape of one event
          </p>
          <pre className="mt-5 overflow-x-auto rounded-2xl bg-cocoa-900 p-5 text-xs leading-relaxed text-cream-100">
{`{
  slug: "rest-as-strategy-panel",
  title: "Rest as Strategy: a panel on recovery & high performance",
  tagline: "Three senior leaders, one coach, on building cultures where rest isn't a reward.",
  description: ["paragraph one…", "paragraph two…"],
  kind: "panel",          // webinar | workshop | training | panel
  status: "upcoming",
  starts_at: "2026-07-12T18:30:00+08:00",
  duration_minutes: 75,
  location: "Online · YouTube Live",
  is_online: true,
  capacity: null,         // null = unlimited
  registered: 1240,       // baseline display count
  price: 0,               // PHP, 0 = free
  host: "Coach Tina Sioson + 3 panelists",
  cover_gradient: "from-gold-500 via-maroon-700 to-maroon-900",
  tags: ["panel", "wellbeing", "free"],
}`}
          </pre>
          <p className="mt-4 text-sm text-ink-400">
            When the Supabase migration runs in production this view becomes a
            real form — the schema is already in <code>schema.sql</code>.
          </p>
        </div>
      </Reveal>
    </>
  );
}
