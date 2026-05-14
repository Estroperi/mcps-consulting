"use client";

import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";
import { type Event, formatEventDate } from "@/data/events";
import {
  IconCalendar,
  IconArrowUpRight,
  IconUsers,
  IconLocation,
  IconClock,
} from "@/components/icons/Icon";
import { cn } from "@/lib/utils";

const KIND_LABEL: Record<Event["kind"], string> = {
  webinar: "Webinar",
  workshop: "Workshop",
  training: "Training",
  panel: "Panel",
};

export function EventCard({ event }: { event: Event }) {
  const isFree = event.price === 0;
  const fullness =
    event.capacity != null
      ? Math.min(100, Math.round((event.registered / event.capacity) * 100))
      : 0;

  return (
    <Link href={`/events/${event.slug}`} className="group block h-full">
      <motion.article
        whileHover={{ y: -6 }}
        transition={{ type: "spring", stiffness: 280, damping: 22 }}
        className="card card-hover gradient-border flex h-full flex-col overflow-hidden"
      >
        {/* Cover */}
        <div
          className={cn(
            "relative flex h-48 items-start overflow-hidden bg-gradient-to-br p-4 text-cream-50",
            event.cover_gradient,
          )}
        >
          {event.cover_image ? (
            <Image
              src={event.cover_image}
              alt=""
              fill
              sizes="(min-width: 1024px) 33vw, 100vw"
              className="object-cover object-top"
            />
          ) : null}
          <div aria-hidden className="absolute inset-0 bg-grain opacity-25" />
          {/* Tint so the chips at top read cleanly over the poster. */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-cocoa-900/55 to-transparent"
          />
          <div className="relative flex w-full items-center justify-between">
            <span className="rounded-full bg-cocoa-900/55 px-3 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.18em] backdrop-blur">
              {KIND_LABEL[event.kind]}
            </span>
            <span
              className={cn(
                "rounded-full px-3 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.18em]",
                isFree
                  ? "bg-cream-50 text-maroon-900"
                  : "bg-gold-500 text-cocoa-900",
              )}
            >
              {isFree ? "Free" : `₱${event.price.toLocaleString()}`}
            </span>
          </div>
        </div>

        {/* Body */}
        <div className="flex flex-1 flex-col p-7">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-maroon-800">
            <span className="inline-flex items-center gap-1.5">
              <IconCalendar className="h-3.5 w-3.5" />
              {formatEventDate(event.starts_at)}
            </span>
          </p>

          <h3 className="mt-3 font-display text-2xl leading-snug text-ink-900">
            {event.title}
          </h3>
          <p className="mt-3 line-clamp-2 text-pretty text-base text-ink-400">
            {event.tagline}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-ink-400">
            <span className="inline-flex items-center gap-1.5">
              <IconClock className="h-3.5 w-3.5" />
              {Math.round(event.duration_minutes / 60 * 10) / 10}h
            </span>
            <span className="inline-flex items-center gap-1.5">
              <IconLocation className="h-3.5 w-3.5" />
              {event.location}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <IconUsers className="h-3.5 w-3.5" />
              {event.capacity != null
                ? `${event.registered} / ${event.capacity}`
                : `${event.registered.toLocaleString()} registered`}
            </span>
          </div>

          {event.capacity != null ? (
            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-bone-100">
              <div
                style={{ width: `${fullness}%` }}
                className={cn(
                  "h-full rounded-full transition-all",
                  fullness >= 80
                    ? "bg-maroon-700"
                    : fullness >= 50
                    ? "bg-gold-500"
                    : "bg-maroon-400",
                )}
              />
            </div>
          ) : null}

          <div className="mt-auto flex items-center gap-1 pt-6 text-sm font-medium text-maroon-800">
            <span className="underline-grow">Register</span>
            <IconArrowUpRight className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </div>
        </div>
      </motion.article>
    </Link>
  );
}
