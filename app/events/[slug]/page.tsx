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

  // Seeded count plus real registrations; event.registered alone left
  // every posted event at 0 however many signed up (8 December 2026).
  const taken = row.taken;
  const filling = event.capacity != null && taken / event.capacity > 0.7;

  return (
    <>
      {/* Hero */}
      <section
        className={cn(
          "relative isolate overflow-hidden grain-overlay bg-gradient-to-br pt-5 pb-6 text-cream-50 md:pt-6 md:pb-7",
          event.cover_gradient,
        )}
      >
        <div aria-hidden className="absolute inset-0 bg-grain opacity-30" />
        <div
          aria-hidden
          className="pointer-events-none absolute -right-40 -top-40 h-[28rem] w-[28rem] rounded-full bg-cream-50/15 blur-3xl"
        />

        <div className="container-x relative">
          {/* Back link and kind on one line — one row less to scroll past. */}
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/events"
              className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.1em] text-cream-100/75 transition hover:text-cream-50"
            >
              <IconChevronLeft className="h-4 w-4" />
              Back to events
            </Link>
            <span className="rounded-full bg-cream-50/15 px-3 py-1 text-xs font-medium uppercase tracking-wider backdrop-blur">
              {event.kind}
            </span>
            {filling ? (
              <span className="rounded-full bg-maroon-900/40 px-3 py-1 text-xs font-semibold uppercase tracking-wider backdrop-blur">
                Filling fast
              </span>
            ) : null}
          </div>

          <h1 className="mt-3 max-w-4xl font-display text-3xl text-balance md:text-4xl">
            {event.title}
          </h1>
          <p className="mt-2 max-w-2xl text-base text-cream-100/90">
            {event.tagline}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-x-8 gap-y-2 text-sm text-cream-100/85">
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
                ? `${taken} of ${event.capacity} registered`
                : `${taken.toLocaleString()} registered`}
            </span>
          </div>
        </div>
      </section>

      {/* Body + register card. Sized to fit one screen without scrolling
          (client, 9 November 2026): the poster sits beside the text, not
          above it, and the text is justified. */}
      <section className="container-x py-5 md:py-6">
        <div className="grid gap-6 lg:grid-cols-12">
          <Reveal direction="left" className="lg:col-span-8">
            <div className={cn("grid gap-6", event.cover_image && "sm:grid-cols-5")}>
              {event.cover_image ? (
                <figure className="overflow-hidden rounded-3xl border border-cocoa-700/10 bg-bone-50 shadow-soft sm:col-span-2 sm:self-start">
                  <div className="relative aspect-square w-full bg-cocoa-900">
                    <Image
                      src={event.cover_image}
                      alt={`${event.title} pubmat`}
                      fill
                      sizes="(min-width: 1024px) 320px, (min-width: 640px) 40vw, 100vw"
                      className="object-cover"
                      priority
                      // A pubmat posted from the console is already shrunk and
                      // served by our own route (/api/events/[slug]/cover).
                      unoptimized={event.cover_image.startsWith("/api/")}
                    />
                  </div>
                  <figcaption className="flex flex-wrap items-center gap-2 px-4 py-2 text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-maroon-800">
                    <IconSparkle className="h-3 w-3" />
                    Event poster
                  </figcaption>
                </figure>
              ) : null}

              <div className={cn(event.cover_image && "sm:col-span-3")}>
                <h2 className="font-display text-2xl text-balance text-ink-900">
                  About this {event.kind}.
                </h2>
                <div className="mt-3 space-y-3 text-justify text-sm leading-relaxed text-ink-900 hyphens-auto">
                  {event.description.map((p, i) => (
                    <p key={i} className="text-sm">{p}</p>
                  ))}
                </div>
                <div className="mt-4 flex items-center gap-3 border-t border-cocoa-700/10 pt-4">
                  <CoachAvatar size="sm" className="shrink-0" />
                  <p className="min-w-0 text-xs text-ink-400">
                    Hosted by{" "}
                    <Link href="/about" className="font-medium text-maroon-800 underline-grow">
                      {event.host}
                    </Link>
                  </p>
                </div>
                {event.tags.length > 0 ? (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {event.tags.map((t) => (
                      <span
                        key={t}
                        className="rounded-full bg-bone-100 px-2.5 py-0.5 text-[0.7rem] text-cocoa-700"
                      >
                        #{t}
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          </Reveal>

          {/* No "One click. Done." or reminder line (client, 9 November 2026). */}
          <Reveal direction="right" className="lg:col-span-4">
            <div className="rounded-3xl border border-cocoa-700/10 bg-bone-50 p-5 shadow-warm-glow lg:sticky lg:top-24">
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-maroon-800">
                <IconSparkle className="-mt-0.5 mr-1 inline-block h-3 w-3" />
                Reserve your seat
              </p>
              <div className="mt-3">
                <EventRegisterForm event={event} />
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Other events */}
      {others.length > 0 ? (
      <section className="container-x pb-12">
        <h2 className="font-display text-2xl text-ink-900">
          More upcoming.
        </h2>
        <div className="mt-5 grid gap-5 md:grid-cols-3">
          {others.map((e) => (
              <Link
                key={e.slug}
                href={`/events/${e.slug}`}
                className="group block h-full"
              >
                <article className="card card-hover flex h-full flex-col p-6">
                  <p className="text-xs font-semibold uppercase tracking-[0.1em] text-maroon-800">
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
