"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { BlockTimeForm, reopenBlock, to12h } from "@/components/admin/ScheduleBlocker";
import type { Booking, ScheduleBlock } from "@/lib/db/store";
import { hasLapsed, requestsOn } from "@/lib/schedule/preferred";
import {
  cellYmd,
  formatManila,
  manilaInstant,
  manilaMonthStart,
  manilaYmd,
} from "@/lib/time/manila";
import {
  IconChevronLeft,
  IconChevronRight,
  IconClose,
  IconMail,
  IconCalendar,
  IconArrowUpRight,
  IconClock,
  IconPlus,
  IconCheck,
} from "@/components/icons/Icon";
import { cn } from "@/lib/utils";

/**
 * Build a Google Calendar quick-add URL.
 *
 * Free integration path (no Google Cloud project / OAuth required):
 * open this URL and Google Calendar prefills a "Create event" form
 * with title, datetime, location, description. Works for any user
 * signed into a Google account.
 */
function googleCalendarUrl(b: Booking): string {
  const start = new Date(b.scheduled_at);
  const end = new Date(start.getTime() + b.duration_minutes * 60 * 1000);
  const fmt = (d: Date) =>
    d
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}Z$/, "Z");
  const lines = [
    `Booking type: ${b.type}`,
    `Client: ${b.name}`,
    `Email: ${b.email}`,
    b.organization ? `Organization: ${b.organization}` : "",
    b.notes ? `\nNotes:\n${b.notes}` : "",
    b.meeting_link ? `\nMeeting link: ${b.meeting_link}` : "",
  ]
    .filter(Boolean)
    .join("\n");
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `MCPS · ${b.type} — ${b.name}`,
    dates: `${fmt(start)}/${fmt(end)}`,
    details: lines,
    location: b.meeting_link ?? "Online",
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

interface Props {
  bookings: Booking[];
  /** Time taken off the calendar — shown so the grid explains its own gaps. */
  blocks?: ScheduleBlock[];
}

/**
 * Month-grid summary that sits above the booking list.
 *   - Green chip  = confirmed (approved by associate)
 *   - Yellow chip = pending (waiting for approval)
 *   - Click any day with bookings → side panel with full details
 *     (who booked, what time, status, approved-by indicator).
 *
 * The list below this calendar still drives approve/reject. Blocking
 * time lives in here: the Block time button opens the form inside this
 * card, and clicking a day shows what's closed on it with a way to
 * reopen it — there is no separate list of blocked dates any more.
 *
 * Days before today are greyed like the neighbouring months' days, so the
 * dates still open to act on stand out. Every day and time is Manila's,
 * whatever the admin's device is set to.
 */
export function BookingsCalendar({ bookings, blocks = [] }: Props) {
  const blocksByDay = React.useMemo(() => {
    const map = new Map<string, ScheduleBlock[]>();
    for (const b of blocks) {
      const list = map.get(b.date) ?? [];
      list.push(b);
      map.set(b.date, list);
    }
    return map;
  }, [blocks]);

  const [cursor, setCursor] = React.useState(() => manilaMonthStart());
  const [selectedKey, setSelectedKey] = React.useState<string | null>(null);
  const router = useRouter();
  const [blocking, setBlocking] = React.useState(false);
  const [blockDate, setBlockDate] = React.useState("");
  const [flash, setFlash] = React.useState<string | null>(null);

  function startBlocking(date = "") {
    setBlockDate(date);
    setBlocking(true);
  }

  async function reopen(id: string) {
    await reopenBlock(id);
    router.refresh();
  }

  const byDay = React.useMemo(() => {
    const map = new Map<string, Booking[]>();
    for (const b of bookings) {
      const key = manilaYmd(b.scheduled_at);
      const arr = map.get(key) ?? [];
      arr.push(b);
      map.set(key, arr);
    }
    // sort each day's list by time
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

  const selected = selectedKey ? byDay.get(selectedKey) ?? [] : null;
  const selectedIsPast = selectedKey !== null && selectedKey < todayKey;
  const selectedHasRequests =
    selectedKey !== null && requestsOn(bookings, selectedKey).length > 0;

  function move(months: number) {
    const next = new Date(cursor);
    next.setMonth(next.getMonth() + months);
    setCursor(next);
    setSelectedKey(null);
  }

  return (
    <article className="card overflow-hidden p-6 md:p-8">
      {/* Header: nav + legend */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => move(-1)}
            aria-label="Previous month"
            className="grid h-9 w-9 place-items-center rounded-full border border-cocoa-700/10 bg-bone-50 text-ink-900 transition hover:border-maroon-700/40"
          >
            <IconChevronLeft className="h-4 w-4" />
          </button>
          <h2 className="font-display text-2xl text-ink-900">{monthLabel}</h2>
          <button
            type="button"
            onClick={() => move(1)}
            aria-label="Next month"
            className="grid h-9 w-9 place-items-center rounded-full border border-cocoa-700/10 bg-bone-50 text-ink-900 transition hover:border-maroon-700/40"
          >
            <IconChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setCursor(manilaMonthStart());
              setSelectedKey(null);
            }}
            className="ml-1 hidden rounded-full border border-cocoa-700/10 px-3 py-1.5 text-xs uppercase tracking-[0.18em] text-ink-400 transition hover:text-maroon-800 sm:inline-block"
          >
            Today
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs text-ink-400">
          <span className="inline-flex items-center gap-1.5 text-[0.65rem] uppercase tracking-[0.22em] text-ink-400">
            <IconClock className="h-3 w-3 text-maroon-800" />
            8:00 AM – 5:00 PM PHT
          </span>
          <LegendChip tone="confirmed">Approved</LegendChip>
          <LegendChip tone="pending">Pending</LegendChip>
          <button
            type="button"
            onClick={() => (blocking ? setBlocking(false) : startBlocking())}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium transition",
              blocking
                ? "bg-cocoa-900 text-cream-50"
                : "bg-maroon-800 text-cream-50 shadow-soft hover:bg-maroon-700",
            )}
          >
            {blocking ? <IconClose className="h-3.5 w-3.5" /> : <IconPlus className="h-3.5 w-3.5" />}
            {blocking ? "Cancel" : "Block time"}
          </button>
        </div>
      </header>

      <AnimatePresence>
        {blocking ? (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="pt-4">
              <BlockTimeForm
                initialDate={blockDate}
                bookings={bookings}
                onDone={(m) => {
                  setBlocking(false);
                  setFlash(m);
                  window.setTimeout(() => setFlash(null), 6000);
                }}
              />
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
      {flash ? (
        <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-maroon-50 px-3 py-1.5 text-xs font-medium text-maroon-800">
          <IconCheck className="h-3.5 w-3.5" />
          {flash}
        </p>
      ) : null}

      {/* Weekday headers */}
      <div className="mt-4 grid grid-cols-7 gap-px overflow-hidden rounded-2xl bg-cocoa-700/10">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <div
            key={d}
            className="bg-bone-50 py-2 text-center text-[0.6rem] font-semibold uppercase tracking-[0.18em] text-ink-400"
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
          const dayBlocks = blocksByDay.get(dKey) ?? [];
          const closedAllDay = dayBlocks.some((b) => b.time === null);
          const confirmedCount = dayBookings.filter(
            (b) => b.status === "confirmed",
          ).length;
          // An expired request is nobody's to answer, so it gets no dot.
          const pendingCount = dayBookings.filter(
            (b) => b.status === "pending" && !hasLapsed(b),
          ).length;
          // Any day from today on can be opened — to see its bookings, or
          // to block or reopen time on it. Past days only if something
          // happened on them.
          const isPast = dKey < todayKey;
          const openable = hasBookings || dayBlocks.length > 0 || !isPast;
          // Gone days read like the neighbouring months' — greyed, so the
          // dates still open to act on stand out.
          const muted = !isCurrentMonth || isPast;

          return (
            <button
              key={i}
              type="button"
              disabled={!openable}
              onClick={() => setSelectedKey(isSelected ? null : dKey)}
              className={cn(
                "relative min-h-[4.75rem] cursor-pointer bg-cream-50 p-2 text-left transition",
                muted && "bg-bone-50/40",
                closedAllDay && "bg-cocoa-900/[0.06]",
                openable
                  ? "hover:bg-cream-100 hover:shadow-soft focus:outline-none focus:ring-2 focus:ring-inset focus:ring-maroon-700"
                  : "cursor-default",
                isSelected && "ring-2 ring-inset ring-maroon-700",
              )}
            >
              <span
                className={cn(
                  "inline-flex h-6 w-6 items-center justify-center rounded-full text-[0.72rem] font-medium",
                  muted ? "text-ink-400/60" : "text-ink-900",
                  isToday && "bg-maroon-800 text-cream-50",
                )}
              >
                {cell.date.getDate()}
              </span>

              {dayBlocks.length > 0 ? (
                <span className="mt-2 block truncate rounded-md bg-cocoa-900/10 px-1.5 py-0.5 text-[0.6rem] font-semibold uppercase tracking-[0.12em] text-cocoa-700">
                  {closedAllDay
                    ? "Closed"
                    : `${dayBlocks.length} slot${dayBlocks.length === 1 ? "" : "s"} off`}
                </span>
              ) : null}

              {hasBookings ? (
                <div className="mt-2 flex flex-col gap-1">
                  {dayBookings.slice(0, 2).map((b) => (
                    <span
                      key={b.id}
                      className={cn(
                        "block truncate rounded-md px-1.5 py-0.5 text-[0.62rem] font-medium",
                        b.status === "confirmed"
                          ? "bg-emerald-100 text-emerald-900"
                          : b.status === "pending" && !hasLapsed(b)
                          ? "bg-amber-100 text-amber-900"
                          : "bg-bone-100 text-ink-400",
                      )}
                    >
                      {formatTime(b.scheduled_at)} · {firstName(b.name)}
                    </span>
                  ))}
                  {dayBookings.length > 2 ? (
                    <span className="block text-[0.62rem] text-ink-400">
                      +{dayBookings.length - 2} more
                    </span>
                  ) : null}
                </div>
              ) : null}

              {confirmedCount + pendingCount > 0 ? (
                <span className="absolute right-2 top-2 inline-flex items-center gap-1">
                  {confirmedCount > 0 ? (
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  ) : null}
                  {pendingCount > 0 ? (
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                  ) : null}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Day detail panel */}
      <AnimatePresence>
        {selected && selectedKey ? (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-6 overflow-hidden rounded-2xl border border-cocoa-700/10 bg-bone-50"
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
                <span className="rounded-full bg-bone-100 px-2 py-0.5 text-[0.6rem] uppercase tracking-[0.18em] text-cocoa-700">
                  {selected.length} booking{selected.length === 1 ? "" : "s"}
                </span>
              </div>
              {/* Nothing is left to block on a day that has gone; a day
                  with requests on it can only have its other times
                  blocked — the form locks the requested ones. */}
              {!selectedIsPast ? (
                <button
                  type="button"
                  onClick={() => startBlocking(selectedKey)}
                  className="ml-auto mr-2 inline-flex items-center gap-1 rounded-full border border-cocoa-700/15 px-3 py-1 text-[0.65rem] font-medium uppercase tracking-[0.14em] text-cocoa-700 transition hover:border-maroon-700 hover:text-maroon-800"
                >
                  <IconPlus className="h-3 w-3" />
                  {selectedHasRequests ? "Block other times" : "Block this day"}
                </button>
              ) : (
                <span className="ml-auto" />
              )}
              <button
                type="button"
                onClick={() => setSelectedKey(null)}
                aria-label="Close day details"
                className="grid h-7 w-7 place-items-center rounded-full text-ink-400 hover:text-ink-900"
              >
                <IconClose className="h-3.5 w-3.5" />
              </button>
            </header>
            <SelectedDayBlocks
              blocks={blocksByDay.get(selectedKey) ?? []}
              onReopen={reopen}
            />
            {selected.length === 0 ? (
              <p className="px-5 py-4 text-xs text-ink-400">No bookings on this day.</p>
            ) : null}
            <ul className="divide-y divide-cocoa-700/5">
              {selected.map((b) => (
                <li
                  key={b.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium text-ink-900">{b.name}</p>
                      <StatusChip status={hasLapsed(b) ? "expired" : b.status} />
                      <span className="text-[0.62rem] uppercase tracking-[0.18em] text-ink-400">
                        {b.type} · {b.duration_minutes} min
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-ink-400">
                      <a
                        href={`mailto:${b.email}`}
                        className="inline-flex items-center gap-1.5 underline-grow"
                      >
                        <IconMail className="h-3.5 w-3.5" />
                        {b.email}
                      </a>
                      {b.organization ? <span>· {b.organization}</span> : null}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2 text-right text-xs">
                    <div>
                      <p className="text-ink-900">
                        {formatTime(b.scheduled_at)} PHT
                      </p>
                      {b.status === "confirmed" ? (
                        <p className="mt-0.5 text-emerald-700">
                          Approved by associate
                        </p>
                      ) : hasLapsed(b) ? (
                        <p className="mt-0.5 text-ink-400">
                          Date passed unanswered
                        </p>
                      ) : b.status === "pending" ? (
                        <p className="mt-0.5 text-amber-700">
                          Awaiting approval
                        </p>
                      ) : (
                        <p className="mt-0.5 text-ink-400 capitalize">{b.status}</p>
                      )}
                    </div>
                    <a
                      href={googleCalendarUrl(b)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full border border-cocoa-700/15 bg-cream-50 px-3 py-1.5 text-[0.65rem] font-medium uppercase tracking-[0.18em] text-ink-900 transition hover:border-maroon-700/40 hover:text-maroon-800"
                    >
                      Add to Google Calendar
                      <IconArrowUpRight className="h-3 w-3" />
                    </a>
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

/** What's closed on the opened day, each piece reopenable in place. */
function SelectedDayBlocks({
  blocks,
  onReopen,
}: {
  blocks: ScheduleBlock[];
  onReopen: (id: string) => void;
}) {
  if (blocks.length === 0) return null;
  const whole = blocks.find((b) => b.time === null);
  const slots = blocks
    .filter((b) => b.time !== null)
    .sort((a, b) => (a.time ?? "").localeCompare(b.time ?? ""));
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-cocoa-700/8 bg-cocoa-900/[0.03] px-5 py-3">
      <span className="text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-ink-400">
        {whole ? "Closed all day" : "Blocked"}
        {blocks[0]?.reason ? " · " + blocks[0].reason : ""}
      </span>
      {(whole ? [whole] : slots).map((b) => (
        <button
          key={b.id}
          type="button"
          onClick={() => onReopen(b.id)}
          title="Reopen"
          className="inline-flex items-center gap-1 rounded-full border border-cocoa-700/15 bg-cream-50 px-2.5 py-1 text-[0.6rem] font-semibold uppercase tracking-[0.14em] text-cocoa-700 transition hover:border-maroon-700 hover:text-maroon-800"
        >
          <IconClose className="h-3 w-3" />
          {b.time === null ? "Reopen day" : to12h(b.time)}
        </button>
      ))}
    </div>
  );
}

function LegendChip({
  tone,
  children,
}: {
  tone: "confirmed" | "pending";
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.18em]",
        tone === "confirmed"
          ? "bg-emerald-100 text-emerald-900"
          : "bg-amber-100 text-amber-900",
      )}
    >
      <span
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          tone === "confirmed" ? "bg-emerald-500" : "bg-amber-500",
        )}
      />
      {children}
    </span>
  );
}

function StatusChip({ status }: { status: string }) {
  const map: Record<string, string> = {
    confirmed: "bg-emerald-100 text-emerald-900",
    pending: "bg-amber-100 text-amber-900",
    rejected: "bg-cocoa-900 text-cream-50",
    cancelled: "bg-bone-100 text-ink-400",
    completed: "bg-bone-100 text-cocoa-700",
    expired: "bg-bone-100 text-ink-400",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-[0.55rem] font-bold uppercase tracking-[0.18em]",
        map[status] ?? "bg-bone-100 text-ink-400",
      )}
    >
      {status === "confirmed" ? "approved" : status}
    </span>
  );
}

function buildMonthGrid(cursor: Date) {
  const firstOfMonth = new Date(cursor);
  firstOfMonth.setDate(1);
  const start = new Date(firstOfMonth);
  start.setDate(1 - firstOfMonth.getDay()); // back up to the Sunday on/before
  const cells: Array<{ date: Date }> = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    cells.push({ date: d });
  }
  return cells;
}

/** A booking's time on Manila's clock, whatever the admin's device is set to. */
function formatTime(iso: string) {
  return formatManila(iso, { hour: "numeric", minute: "2-digit" });
}

function firstName(s: string) {
  return s.split(" ")[0] ?? s;
}
