import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/layout/PageHero";
import { Reveal, RevealStagger, RevealItem } from "@/components/ui/Reveal";
import { EventCard } from "@/components/events/EventCard";
import { upcomingEvents, formatEventDate } from "@/data/events";
import {
  IconArrowRight,
  IconSparkle,
  IconCalendar,
} from "@/components/icons/Icon";

export const metadata: Metadata = {
  title: "Events",
  description:
    "Upcoming webinars, workshops, and training sessions from MCPS Consulting and Coach Tina Sioson.",
};

export default function EventsPage() {
  const list = upcomingEvents();
  const featured = list[0];
  const rest = list.slice(1);

  return (
    <>
      <PageHero
        eyebrow="Events"
        title={
          <>
            Live <span className="accent-ital gradient-text">conversations</span> &amp; cohorts.
          </>
        }
        description="Webinars, workshops, and small-cohort training sessions led by Coach Tina. One-click registration. We'll handle the reminders."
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
        </section>
      ) : null}

      {/* All upcoming */}
      <section id="calendar" className="container-x scroll-mt-32 py-12 md:py-20">
        <Reveal>
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-display-md text-ink-900">
              All upcoming events
            </h2>
            <p className="text-sm text-ink-400">
              {list.length} session{list.length === 1 ? "" : "s"} ·  ₱0–₱8,500
            </p>
          </div>
        </Reveal>

        <RevealStagger className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {rest.map((e) => (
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
