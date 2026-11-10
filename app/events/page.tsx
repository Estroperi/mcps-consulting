import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { PageHero } from "@/components/layout/PageHero";
import { Reveal, RevealStagger, RevealItem } from "@/components/ui/Reveal";
import { EventCard } from "@/components/events/EventCard";
import { formatEventDate } from "@/data/events";
import { openEvents } from "@/lib/events-live";
import {
  IconArrowRight,
  IconSparkle,
  IconCalendar,
} from "@/components/icons/Icon";
import { AskTinaWordmark } from "@/components/ui/AskTinaWordmark";
import { requireMember } from "@/lib/auth/members";

export const metadata: Metadata = {
  title: "Events",
  description:
    "Free upcoming webinars from MCPS Consulting and Coach Tina Sioson.",
};

// An event leaves this page on its own the moment it starts or fills, so
// the list is worked out per request rather than at build time.
export const dynamic = "force-dynamic";

export default async function EventsPage() {
  await requireMember("/events");
  const list = await openEvents();
  const featured = list[0];
  // The banner shows the next event; the grid shows the ones after it, so
  // no event is listed twice on the page (the "More this month" strip,
  // which repeated the grid, is gone too).
  const grid = list.slice(1);

  return (
    <>
      {/* Just the page's name (client, 9 November 2026). */}
      <PageHero title="Events" />

      {/* Featured next event */}
      {featured ? (
        <section className="container-x pb-6">
          <Reveal>
            <Link href={`/events/${featured.slug}`} className="group block">
              <article
                className={`relative overflow-hidden rounded-[2rem] bg-gradient-to-br p-8 text-cream-50 shadow-glow md:p-10 ${featured.cover_gradient}`}
              >
                {featured.cover_image ? (
                  <Image
                    src={featured.cover_image}
                    alt=""
                    fill
                    sizes="100vw"
                    priority
                    className="object-cover object-right opacity-25"
                    unoptimized={featured.cover_image.startsWith("/api/")}
                  />
                ) : null}
                <div aria-hidden className="absolute inset-0 bg-grain opacity-30" />
                <div
                  aria-hidden
                  className="pointer-events-none absolute -right-32 -top-24 h-72 w-72 rounded-full bg-cream-50/15 blur-3xl"
                />
                <div className="relative grid items-center gap-10 md:grid-cols-12">
                  <div className="md:col-span-8">
                    <span className="chip bg-cream-50/15 text-cream-50 backdrop-blur">
                      <IconSparkle className="h-3 w-3" /> Next up
                    </span>
                    <h2 className="mt-4 font-display text-display-md text-balance">
                      {featured.title}
                    </h2>
                    <p className="mt-4 max-w-2xl text-lg text-cream-100/90">
                      {featured.tagline}
                    </p>
                    <p className="mt-6 inline-flex items-center gap-2 text-sm text-cream-100/85">
                      <IconCalendar className="h-4 w-4" />
                      {formatEventDate(featured.starts_at)} ·{" "}
                      {Math.round((featured.duration_minutes / 60) * 10) / 10}h ·{" "}
                      {featured.location}
                    </p>
                  </div>
                  <div className="flex md:col-span-4 md:items-end md:justify-end">
                    <span className="inline-flex items-center gap-2 rounded-full bg-cream-50 px-6 py-3 text-sm font-medium text-maroon-900 transition group-hover:-translate-y-0.5">
                      Register
                      <IconArrowRight />
                    </span>
                  </div>
                </div>
              </article>
            </Link>
          </Reveal>

        </section>
      ) : null}

      {/* The rest of what's coming up */}
      <section id="calendar" className="container-x scroll-mt-24 py-8 md:py-12">
        {grid.length > 0 ? (
        <Reveal>
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-display text-3xl text-ink-900">
              More upcoming events
            </h2>
            <p className="text-sm text-ink-400">
              {list.length} session{list.length === 1 ? "" : "s"} in all · all free
            </p>
          </div>
        </Reveal>
        ) : null}

        {list.length > 0 ? (
        <Reveal>
          <div className={grid.length > 0 ? "mt-4 flex flex-wrap items-center gap-3 text-xs text-ink-400" : "flex flex-wrap items-center gap-3 text-xs text-ink-400"}>
            <AskTinaWordmark />
            <span className="text-ink-400">
              Coach Tina&rsquo;s personal-brand sessions — live on Zoom.
            </span>
          </div>
        </Reveal>
        ) : null}

        <RevealStagger className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {grid.map((e) => (
            <RevealItem key={e.slug} className="h-full">
              <EventCard event={e} />
            </RevealItem>
          ))}
        </RevealStagger>

        {list.length === 0 ? (
          <Reveal>
            <div className="mt-10 rounded-3xl border-2 border-dashed border-maroon-700/25 bg-bone-50/50 p-12 text-center">
              <p className="font-script text-3xl text-maroon-700/80 -rotate-2">
                nothing on the calendar yet
              </p>
              <p className="mt-3 text-ink-400">
                We're between events. New webinars show up here as soon as they open.
              </p>
              <Link href="/newsletter" className="btn-ghost mt-6">
                Read the newsletter
              </Link>
            </div>
          </Reveal>
        ) : null}
      </section>
    </>
  );
}
