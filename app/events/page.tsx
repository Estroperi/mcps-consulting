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

export const metadata: Metadata = {
  title: "Events",
  description:
    "Free upcoming webinars from MCPS Consulting and Coach Tina Sioson.",
};

// An event leaves this page on its own the moment it starts or fills, so
// the list is worked out per request rather than at build time.
export const dynamic = "force-dynamic";

export default async function EventsPage() {
  const list = await openEvents();
  const featured = list[0];
  // Show all upcoming events in the grid (3 sample webinars in the demo).
  const grid = list;
  // Other Month-of-May events highlighted alongside the featured banner.
  const featuredMonth = featured ? new Date(featured.starts_at).getMonth() : null;
  const monthSiblings = list.filter((e, i) => {
    if (i === 0 || featuredMonth === null) return false;
    return new Date(e.starts_at).getMonth() === featuredMonth;
  });

  return (
    <>
      <PageHero
        eyebrow="Events"
        title={
          <>
            Live <span className="accent-ital gradient-text">conversations</span> &amp; cohorts.
          </>
        }
        description="Free live webinars led by Coach Tina. One-click registration. We'll handle the reminders."
      >
        <Link href="#calendar" className="btn-primary">
          See what's coming up <IconArrowRight />
        </Link>
        <Link href="/newsletter" className="btn-ghost">
          Read the field notes
        </Link>
      </PageHero>

      {/* Featured next event */}
      {featured ? (
        <section className="container-x pb-12">
          <Reveal>
            <Link href={`/events/${featured.slug}`} className="group block">
              <article
                className={`relative overflow-hidden rounded-[2rem] bg-gradient-to-br p-10 text-cream-50 shadow-glow md:p-16 ${featured.cover_gradient}`}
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
                    <h2 className="mt-5 font-display text-display-lg text-balance">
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

          {monthSiblings.length > 0 ? (
            <Reveal>
              <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl border border-cocoa-700/10 bg-bone-50 px-5 py-4">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-maroon-50 px-3 py-1 text-[0.6rem] font-semibold uppercase tracking-[0.22em] text-maroon-800">
                  <IconCalendar className="h-3 w-3" />
                  More this month
                </span>
                <ul className="flex flex-wrap items-center gap-3">
                  {monthSiblings.map((e) => (
                    <li key={e.slug}>
                      <Link
                        href={`/events/${e.slug}`}
                        className="group inline-flex items-center gap-2 text-sm text-ink-900 transition hover:text-maroon-800"
                      >
                        <span className="font-medium underline-grow">
                          {e.title.split(" — ")[0].split(":")[0]}
                        </span>
                        <span className="text-xs text-ink-400">
                          {formatEventDate(e.starts_at)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>
          ) : null}
        </section>
      ) : null}

      {/* All upcoming */}
      <section id="calendar" className="container-x scroll-mt-32 py-12 md:py-20">
        <Reveal>
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-display text-display-md text-ink-900">
              All upcoming events
            </h2>
            <p className="text-sm text-ink-400">
              {list.length} session{list.length === 1 ? "" : "s"} · all free
            </p>
          </div>
        </Reveal>

        <Reveal>
          <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-ink-400">
            <AskTinaWordmark />
            <span className="text-ink-400">
              Coach Tina&rsquo;s personal-brand sessions — live on Zoom.
            </span>
          </div>
        </Reveal>

        <RevealStagger className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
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
                We're between events. Subscribe to the newsletter and we'll let you know the moment the next one is open.
              </p>
              <Link href="/newsletter" className="btn-ghost mt-6">
                Subscribe to the newsletter
              </Link>
            </div>
          </Reveal>
        ) : null}
      </section>
    </>
  );
}
