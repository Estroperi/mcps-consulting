import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound, redirect } from "next/navigation";
import { formatEventDate } from "@/data/events";
import { findEvent, liveEvent, openEvents } from "@/lib/events-live";
import { EventRegisterForm } from "@/components/events/EventRegisterForm";
import { Reveal } from "@/components/ui/Reveal";
import { CoachAvatar } from "@/components/ui/CoachAvatar";
import {
  IconChevronLeft,
  IconCalendar,
  IconClock,
  IconLocation,
  IconUsers,
  IconArrowRight,
  IconSparkle,
} from "@/components/icons/Icon";
import { cn } from "@/lib/utils";

interface RouteProps {
  params: { slug: string };
}

// Whether the page exists at all depends on the clock and the seat count,
// so it is decided per request.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: RouteProps): Promise<Metadata> {
  const event = await findEvent(params.slug);
  if (!event) return { title: "Event not found" };
  return {
    title: event.title,
    description: event.tagline,
  };
}

export default async function EventPage({ params }: RouteProps) {
  const row = await liveEvent(params.slug);
  if (!row) notFound();
  // Once an event starts, or every seat is taken, it is gone from the
  // customer's side — an old link lands on the list of what's still
  // open rather than on a page offering a seat that doesn't exist. The
  // admin still has it, under Archived.
  if (row.state !== "open") redirect("/events");
  const event = row.event;
  // Only what a customer could still register for.
  const others = (await openEvents()).filter((e) => e.slug !== event.slug).slice(0, 3);

  const filling = event.capacity != null && event.registered / event.capacity > 0.7;

  return (
    <>
      {/* Hero */}
      <section
        className={cn(
          "relative isolate overflow-hidden grain-overlay bg-gradient-to-br pt-16 pb-20 text-cream-50 md:pt-24 md:pb-28",
          event.cover_gradient,
        )}
      >
        <div aria-hidden className="absolute inset-0 bg-grain opacity-30" />
        <div
          aria-hidden
          className="pointer-events-none absolute -right-40 -top-40 h-[28rem] w-[28rem] rounded-full bg-cream-50/15 blur-3xl"
        />

        <div className="container-x relative">
          <Link
            href="/events"
            className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.22em] text-cream-100/75 transition hover:text-cream-50"
          >
            <IconChevronLeft className="h-4 w-4" />
            Back to events
          </Link>

          <div className="mt-8 flex items-center gap-2">
            <span className="rounded-full bg-cream-50/15 px-3 py-1 text-xs font-medium uppercase tracking-wider backdrop-blur">
              {event.kind}
            </span>
            {filling ? (
              <span className="rounded-full bg-maroon-900/40 px-3 py-1 text-xs font-semibold uppercase tracking-wider backdrop-blur">
                Filling fast
              </span>
            ) : null}
          </div>

          <h1 className="mt-5 max-w-4xl font-display text-display-lg text-balance">
            {event.title}
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-cream-100/90">
            {event.tagline}
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-3 text-sm text-cream-100/85">
            <span className="inline-flex items-center gap-2">
              <IconCalendar className="h-4 w-4 text-gold-400" />
              {formatEventDate(event.starts_at)}
            </span>
            <span className="inline-flex items-center gap-2">
              <IconClock className="h-4 w-4 text-gold-400" />
              {Math.round((event.duration_minutes / 60) * 10) / 10}h
            </span>
            <span className="inline-flex items-center gap-2">
              <IconLocation className="h-4 w-4 text-gold-400" />
              {event.location}
            </span>
            <span className="inline-flex items-center gap-2">
              <IconUsers className="h-4 w-4 text-gold-400" />
              {event.capacity != null
                ? `${event.registered} of ${event.capacity} registered`
                : `${event.registered.toLocaleString()} registered`}
            </span>
          </div>
        </div>
      </section>

      {/* Body + sticky register card */}
      <section className="container-x py-16 md:py-24">
        <div className="grid gap-10 lg:grid-cols-12">
          <Reveal direction="left" className="lg:col-span-7">
            {event.cover_image ? (
              <figure className="mb-12 overflow-hidden rounded-3xl border border-cocoa-700/10 bg-bone-50 shadow-soft">
                <div className="relative aspect-[16/10] w-full bg-cocoa-900">
                  <Image
                    src={event.cover_image}
                    alt={`${event.title} pubmat`}
                    fill
                    sizes="(min-width: 1024px) 720px, 100vw"
                    className="object-cover"
                    priority
                    // A pubmat posted from the console is already shrunk and
                    // served by our own route (/api/events/[slug]/cover).
                    unoptimized={event.cover_image.startsWith("/api/")}
                  />
                </div>
                <figcaption className="flex flex-wrap items-center gap-2 px-5 py-3 text-[0.65rem] font-semibold uppercase tracking-[0.22em] text-maroon-800">
                  <IconSparkle className="h-3 w-3" />
                  Event poster
                </figcaption>
              </figure>
            ) : null}

            <h2 className="font-display text-display-md text-balance text-ink-900">
              About this {event.kind}.
            </h2>
            <div className="mt-6 space-y-5 text-pretty text-lg leading-relaxed text-ink-900">
              {event.description.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>

            <div className="mt-12 rounded-3xl border border-cocoa-700/10 bg-bone-50 p-8 shadow-soft">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-maroon-800">
                Hosted by
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-5">
                <CoachAvatar size="md" className="shrink-0" />
                <div className="min-w-0">
                  <p className="font-display text-2xl text-ink-900">
                    {event.host}
                  </p>
                  <p className="mt-1 text-base text-ink-400">
                    ICF Professional Certified Coach. Founder of MCPS Consulting.
                  </p>
                  <Link
                    href="/about"
                    className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-maroon-800"
                  >
                    <span className="underline-grow">More about Coach Tina</span>
                    <IconArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </div>

            <div className="mt-12 flex flex-wrap gap-2">
              {event.tags.map((t) => (
                <span
                  key={t}
                  className="rounded-full bg-bone-100 px-3 py-1 text-xs text-cocoa-700"
                >
                  #{t}
                </span>
              ))}
            </div>
          </Reveal>

          <Reveal direction="right" className="lg:col-span-5">
            <div className="sticky top-32 rounded-3xl border border-cocoa-700/10 bg-bone-50 p-8 shadow-warm-glow">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-maroon-800">
                <IconSparkle className="-mt-0.5 mr-1 inline-block h-3 w-3" />
                Reserve your seat
              </p>
              <h3 className="mt-3 font-display text-2xl text-ink-900">
                One click. Done.
              </h3>
              <p className="mt-2 text-sm text-ink-400">
                We'll send your join link 24h ahead, plus a 30-min reminder.
              </p>
              <div className="mt-6">
                <EventRegisterForm event={event} />
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Other events */}
      {others.length > 0 ? (
      <section className="container-x pb-24">
        <h2 className="font-display text-display-md text-ink-900">
          More upcoming.
        </h2>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {others.map((e) => (
              <Link
                key={e.slug}
                href={`/events/${e.slug}`}
                className="group block h-full"
              >
                <article className="card card-hover flex h-full flex-col p-6">
                  <p className="text-xs font-semibold uppercase tracking-[0.22em] text-maroon-800">
                    {formatEventDate(e.starts_at)}
                  </p>
                  <h3 className="mt-3 font-display text-xl text-ink-900">{e.title}</h3>
                  <p className="mt-2 line-clamp-2 text-sm text-ink-400">
                    {e.tagline}
                  </p>
                  <span className="mt-auto inline-flex items-center gap-1 pt-5 text-sm font-medium text-maroon-800">
                    <span className="underline-grow">Register</span>
                    <IconArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </article>
              </Link>
            ))}
        </div>
      </section>
      ) : null}
    </>
  );
}
