import type { Metadata } from "next";
import Link from "next/link";
import { formatEventDate } from "@/data/events";
import { liveEvents, type LiveEvent } from "@/lib/events-live";
import { Reveal } from "@/components/ui/Reveal";
import {
  IconArrowRight,
  IconUsers,
  IconCalendar,
  IconSparkle,
} from "@/components/icons/Icon";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Consultant · Events" };
export const dynamic = "force-dynamic";

/**
 * Upcoming and Archived.
 *
 * Nobody moves an event between the two. The moment an event starts, or
 * fills before it starts, customers stop seeing it and it drops into
 * Archived here — still openable, registrants and all, because the admin
 * is the one person who still needs it after the fact.
 */
export default async function AdminEventsPage() {
  const rows = await liveEvents();
  const upcoming = rows.filter((r) => r.state === "open");
  // Most recent first: the one that just ran or just filled is the one
  // being looked for.
  const archived = rows
    .filter((r) => r.state !== "open")
    .sort(
      (a, b) =>
        new Date(b.event.starts_at).getTime() - new Date(a.event.starts_at).getTime(),
    );

  const totalLive = rows.reduce((acc, r) => acc + r.live, 0);

  return (
    <>
      <Reveal>
        <header className="mb-8 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-script text-3xl text-maroon-700/80 -rotate-2">
              free webinars,
            </p>
            <h1 className="mt-1 font-display text-display-md text-ink-900">
              Events.
            </h1>
            <p className="mt-2 text-sm text-ink-400">
              {upcoming.length} upcoming · {archived.length} archived ·{" "}
              {totalLive.toLocaleString()} registrations through the site
            </p>
          </div>
          <Link href="/admin/events/new" className="btn-primary">
            <IconSparkle className="h-4 w-4" /> New event
            <IconArrowRight />
          </Link>
        </header>
      </Reveal>

      <section>
        <h2 className="mb-4 text-xs font-semibold uppercase tracking-[0.22em] text-ink-400">
          Upcoming · visible to customers
        </h2>
        {upcoming.length === 0 ? (
          <div className="rounded-3xl border-2 border-dashed border-maroon-700/20 bg-bone-50/60 p-8 text-center text-sm text-ink-400">
            Nothing open right now. Customers see an empty events page until
            the next one is posted.
          </div>
        ) : (
          <div className="grid gap-5">
            {upcoming.map((row) => (
              <EventRow key={row.event.slug} row={row} />
            ))}
          </div>
        )}
      </section>

      <section className="mt-12">
        <h2 className="mb-1 text-xs font-semibold uppercase tracking-[0.22em] text-ink-400">
          Archived · hidden from customers
        </h2>
        <p className="mb-4 text-xs text-ink-400">
          Events move here on their own once they start, or once every seat is
          taken before they do.
        </p>
        {archived.length === 0 ? (
          <div className="rounded-3xl border-2 border-dashed border-cocoa-700/15 p-8 text-center text-sm text-ink-400">
            Nothing archived yet.
          </div>
        ) : (
          <div className="grid gap-5">
            {archived.map((row) => (
              <EventRow key={row.event.slug} row={row} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}

const STATE_CHIP: Record<LiveEvent["state"], { label: string; tone: string }> = {
  open: { label: "Open", tone: "bg-maroon-50 text-maroon-800" },
  full: { label: "Full · archived", tone: "bg-gold-500/20 text-cocoa-900" },
  started: { label: "Started · archived", tone: "bg-cocoa-900 text-cream-50" },
};

function EventRow({ row }: { row: LiveEvent }) {
  const { event, live, state } = row;
  // The admin count is the live registrations, so it matches the
  // registrants table on the detail page.
  const total = live;
  const pct =
    event.capacity != null
      ? Math.min(100, Math.round((total / event.capacity) * 100))
      : null;
  const chip = STATE_CHIP[state];
  const archived = state !== "open";

  return (
    <Reveal>
      <Link href={`/admin/events/${event.slug}`} className="group block">
        <article
          className={cn(
            "card card-hover p-6 md:p-7",
            archived ? "opacity-80" : "gradient-border",
          )}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-[0.6rem] font-bold uppercase tracking-[0.18em]",
                    chip.tone,
                  )}
                >
                  {chip.label}
                </span>
                <span className="text-xs text-maroon-800">
                  <IconCalendar className="mr-1 inline-block h-3 w-3" />
                  {formatEventDate(event.starts_at)}
                </span>
              </div>
              <h3 className="mt-3 font-display text-2xl text-ink-900 group-hover:text-maroon-800">
                {event.title}
              </h3>
              <p className="mt-2 line-clamp-2 text-sm text-ink-400">{event.tagline}</p>
            </div>
            <div className="text-right">
              <p className="font-display text-2xl text-ink-900">
                {total.toLocaleString()}
                {event.capacity != null ? (
                  <span className="text-base text-ink-400">
                    {" "}
                    / {event.capacity.toLocaleString()}
                  </span>
                ) : null}
              </p>
              <p className="text-[0.65rem] uppercase tracking-[0.22em] text-ink-400">
                registered
              </p>
            </div>
          </div>

          {pct != null ? (
            <div className="mt-5">
              <div className="h-2 overflow-hidden rounded-full bg-bone-100">
                <div
                  style={{ width: `${pct}%` }}
                  className={cn(
                    "h-full",
                    pct >= 80 ? "bg-maroon-700" : pct >= 50 ? "bg-gold-500" : "bg-maroon-400",
                  )}
                />
              </div>
              <p className="mt-1.5 text-[0.65rem] uppercase tracking-[0.22em] text-ink-400">
                {pct}% full
              </p>
            </div>
          ) : null}

          <div className="mt-5 flex items-center justify-between text-sm">
            <span className="inline-flex items-center gap-1.5 text-ink-400">
              <IconUsers className="h-4 w-4" />
              {live} registered through the site
            </span>
            <span className="inline-flex items-center gap-1 text-maroon-800">
              <span className="underline-grow">View registrants</span>
              <IconArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </span>
          </div>
        </article>
      </Link>
    </Reveal>
  );
}
