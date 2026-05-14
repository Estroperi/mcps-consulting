import type { Metadata } from "next";
import Link from "next/link";
import { events as catalog, formatEventDate } from "@/data/events";
import { EventRegistrations } from "@/lib/db/store";
import { Reveal } from "@/components/ui/Reveal";
import {
  IconArrowRight,
  IconUsers,
  IconCalendar,
  IconSparkle,
} from "@/components/icons/Icon";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Admin · Events" };
export const dynamic = "force-dynamic";

export default async function AdminEventsPage() {
  const stats = await Promise.all(
    catalog.map(async (e) => ({
      event: e,
      live: await EventRegistrations.countForEvent(e.slug),
    })),
  );

  const upcoming = stats
    .filter((s) => s.event.status === "upcoming")
    .sort(
      (a, b) =>
        new Date(a.event.starts_at).getTime() -
        new Date(b.event.starts_at).getTime(),
    );

  const totalLive = stats.reduce((acc, s) => acc + s.live, 0);
  const totalDisplay = catalog.reduce((acc, e) => acc + e.registered, 0);

  return (
    <>
      <Reveal>
        <header className="mb-8 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-script text-3xl text-maroon-700/80 -rotate-2">
              webinars &amp; workshops,
            </p>
            <h1 className="mt-1 font-display text-display-md text-ink-900">
              Events.
            </h1>
            <p className="mt-2 text-sm text-ink-400">
              {upcoming.length} upcoming · {totalLive.toLocaleString()} new
              registrations · {totalDisplay.toLocaleString()} total interest
            </p>
          </div>
          <Link href="/admin/events/new" className="btn-primary">
            <IconSparkle className="h-4 w-4" /> New event
            <IconArrowRight />
          </Link>
        </header>
      </Reveal>

      <div className="grid gap-5">
        {upcoming.map(({ event, live }) => {
          // Admin list reflects live registrations so the number matches
          // the per-event registrants table on the detail page.
          const total = live;
          const pct =
            event.capacity != null
              ? Math.min(100, Math.round((total / event.capacity) * 100))
              : null;
          return (
            <Reveal key={event.slug}>
              <Link
                href={`/admin/events/${event.slug}`}
                className="group block"
              >
                <article className="card card-hover gradient-border p-6 md:p-7">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-bone-100 px-2.5 py-0.5 text-[0.6rem] font-bold uppercase tracking-[0.18em] text-cocoa-700">
                          {event.kind}
                        </span>
                        <span className="text-xs text-maroon-800">
                          <IconCalendar className="mr-1 inline-block h-3 w-3" />
                          {formatEventDate(event.starts_at)}
                        </span>
                      </div>
                      <h2 className="mt-3 font-display text-2xl text-ink-900 group-hover:text-maroon-800">
                        {event.title}
                      </h2>
                      <p className="mt-2 line-clamp-2 text-sm text-ink-400">
                        {event.tagline}
                      </p>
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
                            pct >= 80
                              ? "bg-maroon-700"
                              : pct >= 50
                              ? "bg-gold-500"
                              : "bg-maroon-400",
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
                      +{live} new this session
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
        })}
      </div>
    </>
  );
}
