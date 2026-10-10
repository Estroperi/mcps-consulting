"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { Booking } from "@/lib/db/store";
import {
  IconChevronLeft,
  IconChevronRight,
  IconClose,
  IconCalendar,
  IconArrowUpRight,
  IconClock,
} from "@/components/icons/Icon";
import { cn } from "@/lib/utils";
import { appointmentStatus, bookingStatus } from "@/lib/appointments";
import {
  cellYmd,
  formatManila,
  manilaInstant,
  manilaMonthStart,
  manilaYmd,
} from "@/lib/time/manila";

/**
 * The customer's own booking calendar.
 *
 * The admin has had a month view of every booking for a while; this is
 * the same idea pointed the other way — one person's requests, with the
 * decision on each one visible without emailing anyone. Pending,
 * approved and declined are three different colours on purpose: "did
 * they take my slot?" is the only question this view exists to answer.
 *
 * The status vocabulary lives in lib/appointments.ts so the server-
 * rendered pages can read it too.
 */

export function AppointmentStatusPill({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const meta = appointmentStatus(status);
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[0.6rem] font-bold uppercase tracking-[0.18em]",
        meta.chip,
        className,
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", meta.dot)} />
      {meta.label}
    </span>
  );
}

export function AppointmentsCalendar({ bookings }: { bookings: Booking[] }) {
  const [cursor, setCursor] = React.useState(() => {
    // Open on the month holding the next thing that needs attention,
    // not blindly on today — a request three weeks out is the whole
    // reason someone opens this page.
    const upcoming = bookings
      .filter((b) => new Date(b.scheduled_at) >= new Date())
      .sort(
        (a, b) =>
          new Date(a.scheduled_at).getTime() -
          new Date(b.scheduled_at).getTime(),
      )[0];
    return manilaMonthStart(upcoming ? upcoming.scheduled_at : Date.now());
  });
  const [selectedKey, setSelectedKey] = React.useState<string | null>(null);

  const byDay = React.useMemo(() => {
    const map = new Map<string, Booking[]>();
    for (const b of bookings) {
      const key = manilaYmd(b.scheduled_at);
      const arr = map.get(key) ?? [];
      arr.push(b);
      map.set(key, arr);
    }
    for (const arr of map.values()) {
      arr.sort(
        (a, b) =>
          new Date(a.scheduled_at).getTime() -
          new Date(b.scheduled_at).getTime(),
      );
    }
    return map;
  }, [bookings]);

  const grid = React.useMemo(() => buildMonthGrid(cursor), [cursor]);
  const monthLabel = cursor.toLocaleString("en-US", {
    month: "long",
    year: "numeric",
  });
  const todayKey = manilaYmd();
  const selected = selectedKey ? (byDay.get(selectedKey) ?? []) : null;

  function move(months: number) {
    const next = new Date(cursor);
    next.setMonth(next.getMonth() + months);
    setCursor(next);
    setSelectedKey(null);
  }

  return (
    // Compact (client, 11 October 2026: the calendar was overwhelming).
    <article className="card overflow-hidden p-4 md:p-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => move(-1)}
            aria-label="Previous month"
            className="grid h-7 w-7 place-items-center rounded-full border border-cocoa-700/10 bg-bone-50 text-ink-900 transition hover:border-maroon-700/40"
          >
            <IconChevronLeft className="h-3.5 w-3.5" />
          </button>
          <h2 className="font-display text-lg text-ink-900">{monthLabel}</h2>
          <button
            type="button"
            onClick={() => move(1)}
            aria-label="Next month"
            className="grid h-7 w-7 place-items-center rounded-full border border-cocoa-700/10 bg-bone-50 text-ink-900 transition hover:border-maroon-700/40"
          >
            <IconChevronRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setCursor(manilaMonthStart());
              setSelectedKey(null);
            }}
            className="ml-1 hidden rounded-full border border-cocoa-700/10 px-2.5 py-1 text-[0.6rem] uppercase tracking-[0.18em] text-ink-400 transition hover:text-maroon-800 sm:inline-block"
          >
            Today
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(["pending", "confirmed", "rejected"] as const).map((s) => (
            <AppointmentStatusPill key={s} status={s} />
          ))}
        </div>
      </header>

      <div className="mt-4 grid grid-cols-7 gap-px overflow-hidden rounded-xl bg-cocoa-700/10">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <div
            key={d}
            className="bg-bone-50 py-1.5 text-center text-[0.55rem] font-semibold uppercase tracking-[0.16em] text-ink-400"
          >
            {d}
          </div>
        ))}
        {grid.map((cell, i) => {
          const dKey = cellYmd(cell.date);
          const dayBookings = byDay.get(dKey) ?? [];
          const isCurrentMonth = cell.date.getMonth() === cursor.getMonth();
          const isToday = dKey === todayKey;
          const isSelected = dKey === selectedKey;
          const hasBookings = dayBookings.length > 0;
          // Days already gone read like the neighbouring months' — greyed,
          // so the dates still ahead stand out.
          const muted = !isCurrentMonth || dKey < todayKey;

          return (
            <button
              key={i}
              type="button"
              disabled={!hasBookings}
              onClick={() => setSelectedKey(isSelected ? null : dKey)}
              className={cn(
                "relative min-h-[3.1rem] bg-cream-50 p-1.5 text-left transition",
                muted && "bg-bone-50/40",
                hasBookings
                  ? "cursor-pointer hover:bg-cream-100 hover:shadow-soft focus:outline-none focus:ring-2 focus:ring-inset focus:ring-maroon-700"
                  : "cursor-default",
                isSelected && "ring-2 ring-inset ring-maroon-700",
              )}
            >
              <span
                className={cn(
                  "inline-flex h-5 w-5 items-center justify-center rounded-full text-[0.65rem] font-medium",
                  muted ? "text-ink-400/60" : "text-ink-900",
                  isToday && "bg-maroon-800 text-cream-50",
                )}
              >
                {cell.date.getDate()}
              </span>

              {hasBookings ? (
                <div className="mt-1 flex flex-col gap-0.5">
                  {dayBookings.slice(0, 1).map((b) => (
                    <span
                      key={b.id}
                      className={cn(
                        "block truncate rounded px-1 py-px text-[0.55rem] font-medium",
                        appointmentStatus(bookingStatus(b)).chip,
                      )}
                    >
                      {formatTime(b.scheduled_at)} · {b.type}
                    </span>
                  ))}
                  {dayBookings.length > 1 ? (
                    <span className="block text-[0.55rem] text-ink-400">
                      +{dayBookings.length - 1} more
                    </span>
                  ) : null}
                </div>
              ) : null}
            </button>
          );
        })}
      </div>

      <AnimatePresence>
        {selected && selectedKey ? (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-4 overflow-hidden rounded-2xl border border-cocoa-700/10 bg-bone-50"
          >
            <header className="flex items-center justify-between border-b border-cocoa-700/8 px-5 py-3">
              <div className="inline-flex items-center gap-2">
                <IconCalendar className="h-4 w-4 text-maroon-800" />
                <p className="font-display text-base text-ink-900">
                  {formatManila(manilaInstant(selectedKey) ?? selectedKey, {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                  })}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedKey(null)}
                aria-label="Close day details"
                className="grid h-7 w-7 place-items-center rounded-full text-ink-400 hover:text-ink-900"
              >
                <IconClose className="h-3.5 w-3.5" />
              </button>
            </header>
            <ul className="divide-y divide-cocoa-700/5">
              {selected.map((b) => (
                <li key={b.id} className="px-5 py-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium capitalize text-ink-900">
                          {b.type}
                        </p>
                        <AppointmentStatusPill status={bookingStatus(b)} />
                      </div>
                      <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-ink-400">
                        <IconClock className="h-3.5 w-3.5" />
                        {formatTime(b.scheduled_at)} PHT ·{" "}
                        {b.duration_minutes} min
                      </p>
                      <p className="mt-1 text-xs text-ink-400">
                        {appointmentStatus(bookingStatus(b)).blurb}
                      </p>
                      {b.status === "rejected" && b.rejection_reason ? (
                        <p className="mt-2 rounded-xl bg-cocoa-900/5 px-3 py-2 text-xs text-cocoa-700">
                          {b.rejection_reason}
                        </p>
                      ) : null}
                    </div>
                    {b.meeting_link && b.status === "confirmed" ? (
                      <a
                        href={b.meeting_link}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-maroon-800 px-4 py-2 text-xs font-medium text-cream-50 transition hover:bg-maroon-700"
                      >
                        Join meeting
                        <IconArrowUpRight className="h-3.5 w-3.5" />
                      </a>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </article>
  );
}

function buildMonthGrid(cursor: Date) {
  const firstOfMonth = new Date(cursor);
  firstOfMonth.setDate(1);
  const start = new Date(firstOfMonth);
  start.setDate(1 - firstOfMonth.getDay());
  const cells: Array<{ date: Date }> = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    cells.push({ date: d });
  }
  return cells;
}

/** A booking's time on Manila's clock — the "PHT" printed beside it. */
function formatTime(iso: string) {
  return formatManila(iso, { hour: "numeric", minute: "2-digit" });
}
