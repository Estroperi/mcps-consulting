"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { BlockTimeForm, reopenBlock, to12h } from "@/components/admin/ScheduleBlocker";
import { focusBooking } from "@/components/admin/BookingsList";
import type { Booking, ScheduleBlock } from "@/lib/db/store";
import {
  hasLapsed,
  notesWithoutPreferred,
  preferredTimesOf,
  requestsOn,
} from "@/lib/schedule/preferred";
import { splitTopic } from "@/lib/schedule/topics";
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
  IconCalendar,
  IconArrowUpRight,
  IconArrowRight,
  IconClock,
  IconPlus,
  IconCheck,
  IconLock,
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

/** Waiting on an answer — an expired request isn't. */
const waiting = (b: Booking) => b.status === "pending" && !hasLapsed(b);

/**
 * The bookings month, small, with the chosen day listed beside it.
 *
 * The client asked (9 October 2026) for a smaller calendar, and for a
 * click on a date to list everything on that day at the side: the
 * pending requests, the approved meetings and the blocked time. Each cell
 * now carries counts rather than names, and the day list does the
 * explaining — a pending request there jumps to its row below, where it
 * is answered.
 *
 * Blocking time lives in here too: the Block time button opens the form
 * inside this card, and the day list shows what's closed with a way to
 * reopen it — there is no separate list of blocked dates.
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

  const todayKey = manilaYmd();
  const [cursor, setCursor] = React.useState(() => manilaMonthStart());
  // Today is open from the start, so the side list is never empty on arrival.
  const [selectedKey, setSelectedKey] = React.useState<string | null>(todayKey);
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

  function move(months: number) {
    const next = new Date(cursor);
    next.setMonth(next.getMonth() + months);
    setCursor(next);
  }

  return (
    <article className="card overflow-hidden p-5 md:p-6">
      {/* Header: nav + legend */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => move(-1)}
            aria-label="Previous month"
            className="grid h-8 w-8 place-items-center rounded-full border border-cocoa-700/10 bg-bone-50 text-ink-900 transition hover:border-maroon-700/40"
          >
            <IconChevronLeft className="h-4 w-4" />
          </button>
          <h2 className="min-w-[9.5rem] text-center font-display text-xl text-ink-900">
            {monthLabel}
          </h2>
          <button
            type="button"
            onClick={() => move(1)}
            aria-label="Next month"
            className="grid h-8 w-8 place-items-center rounded-full border border-cocoa-700/10 bg-bone-50 text-ink-900 transition hover:border-maroon-700/40"
          >
            <IconChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setCursor(manilaMonthStart());
              setSelectedKey(todayKey);
            }}
            className="ml-1 hidden rounded-full border border-cocoa-700/10 px-3 py-1.5 text-xs uppercase tracking-[0.18em] text-ink-400 transition hover:text-maroon-800 sm:inline-block"
          >
            Today
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 text-xs text-ink-400">
          <span className="inline-flex items-center gap-1.5 text-[0.62rem] uppercase tracking-[0.2em] text-ink-400">
            <IconClock className="h-3 w-3 text-maroon-800" />
            8:00 AM – 5:00 PM PHT
          </span>
          <LegendDot tone="pending">Pending</LegendDot>
          <LegendDot tone="confirmed">Approved</LegendDot>
          <LegendDot tone="blocked">Blocked</LegendDot>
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

      <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,23rem)]">
        {/* The month, compact: a number and counts per day. */}
        <div className="grid grid-cols-7 gap-px self-start overflow-hidden rounded-2xl bg-cocoa-700/10">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
            <div
              key={d}
              className="bg-bone-50 py-1.5 text-center text-[0.58rem] font-semibold uppercase tracking-[0.16em] text-ink-400"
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
            const dayBlocks = blocksByDay.get(dKey) ?? [];
            const closedAllDay = dayBlocks.some((b) => b.time === null);
            const confirmedCount = dayBookings.filter(
              (b) => b.status === "confirmed",
            ).length;
            // An expired request is nobody's to answer, so it isn't counted.
            const pendingCount = dayBookings.filter(waiting).length;
            // Any day from today on can be opened — to see its bookings, or
            // to block or reopen time on it. Past days only if something
            // happened on them.
            const isPast = dKey < todayKey;
            const openable = dayBookings.length > 0 || dayBlocks.length > 0 || !isPast;
            // Gone days read like the neighbouring months' — greyed, so the
            // dates still open to act on stand out.
            const muted = !isCurrentMonth || isPast;

            return (
              <button
                key={i}
                type="button"
                disabled={!openable}
                onClick={() => setSelectedKey(dKey)}
                aria-pressed={isSelected}
                aria-label={`${formatManila(manilaInstant(dKey) ?? dKey, { month: "long", day: "numeric" })}${
                  pendingCount ? `, ${pendingCount} pending` : ""
                }${confirmedCount ? `, ${confirmedCount} approved` : ""}${
                  dayBlocks.length ? ", blocked time" : ""
                }`}
                className={cn(
                  "relative flex min-h-[3.25rem] flex-col items-start bg-cream-50 p-1.5 text-left transition",
                  muted && "bg-bone-50/40",
                  closedAllDay && "bg-cocoa-900/[0.06]",
                  openable
                    ? "cursor-pointer hover:bg-cream-100 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-maroon-700"
                    : "cursor-default",
                  isSelected && "bg-maroon-50 ring-2 ring-inset ring-maroon-700",
                )}
              >
                <span
                  className={cn(
                    "inline-flex h-5 w-5 items-center justify-center rounded-full text-[0.68rem] font-medium",
                    muted ? "text-ink-400/60" : "text-ink-900",
                    isToday && "bg-maroon-800 text-cream-50",
                  )}
                >
                  {cell.date.getDate()}
                </span>
                <span className="mt-auto flex flex-wrap items-center gap-1">
                  {pendingCount > 0 ? (
                    <Count tone="pending" n={pendingCount} />
                  ) : null}
                  {confirmedCount > 0 ? (
                    <Count tone="confirmed" n={confirmedCount} />
                  ) : null}
                  {dayBlocks.length > 0 ? (
                    <span
                      title={closedAllDay ? "Closed all day" : "Some time blocked"}
                      className="inline-flex h-4 items-center rounded bg-cocoa-900/10 px-1 text-cocoa-700"
                    >
                      <IconLock className="h-2.5 w-2.5" />
                    </span>
                  ) : null}
                </span>
              </button>
            );
          })}
        </div>

        {/* The chosen day, everything on it. On a wide screen it sits
            beside the month and scrolls within the month's height. */}
        <div className="relative min-h-[16rem]">
          <aside className="flex flex-col overflow-hidden rounded-2xl border border-cocoa-700/10 bg-bone-50 lg:absolute lg:inset-0">
            {selectedKey ? (
              <DayList
                day={selectedKey}
                todayKey={todayKey}
                bookings={byDay.get(selectedKey) ?? []}
                allBookings={bookings}
                blocks={blocksByDay.get(selectedKey) ?? []}
                onBlock={() => startBlocking(selectedKey)}
                onReopen={reopen}
              />
            ) : (
              <div className="grid flex-1 place-items-center p-6 text-center">
                <p className="text-sm text-ink-400">
                  <IconCalendar className="mx-auto mb-2 h-5 w-5 text-maroon-800" />
                  Click a date to see everything on it.
                </p>
              </div>
            )}
          </aside>
        </div>
      </div>
    </article>
  );
}

/* ─── The day list ───────────────────────────────────────────────────── */

function DayList({
  day,
  todayKey,
  bookings,
  allBookings,
  blocks,
  onBlock,
  onReopen,
}: {
  day: string;
  todayKey: string;
  bookings: Booking[];
  allBookings: Booking[];
  blocks: ScheduleBlock[];
  onBlock: () => void;
  onReopen: (id: string) => void;
}) {
  const isPast = day < todayKey;
  const hasRequests = requestsOn(allBookings, day).length > 0;
  const pending = bookings.filter(waiting);
  const approved = bookings.filter((b) => b.status === "confirmed" || b.status === "completed");
  const closed = bookings.filter(
    (b) => b.status === "rejected" || b.status === "cancelled" || hasLapsed(b),
  );
  const whole = blocks.find((b) => b.time === null);
  const slots = blocks
    .filter((b) => b.time !== null)
    .sort((a, b) => (a.time ?? "").localeCompare(b.time ?? ""));
  const empty = bookings.length === 0 && blocks.length === 0;

  return (
    <>
      <header className="flex flex-wrap items-center gap-2 border-b border-cocoa-700/8 px-4 py-3">
        <IconCalendar className="h-4 w-4 shrink-0 text-maroon-800" />
        <p className="flex-1 whitespace-nowrap font-display text-base text-ink-900">
          {formatManila(manilaInstant(day) ?? day, {
            weekday: "short",
            month: "long",
            day: "numeric",
          })}
        </p>
        {/* Nothing is left to block on a day that has gone; a day with
            requests on it can only have its other times blocked — the
            form locks the requested ones. */}
        {!isPast ? (
          <button
            type="button"
            onClick={onBlock}
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-cocoa-700/15 px-2.5 py-1 text-[0.6rem] font-medium uppercase tracking-[0.14em] text-cocoa-700 transition hover:border-maroon-700 hover:text-maroon-800"
          >
            <IconPlus className="h-3 w-3" />
            {hasRequests ? "Block other times" : whole ? "Block" : "Block this day"}
          </button>
        ) : null}
      </header>

      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-3">
        {empty ? (
          <p className="text-xs text-ink-400">
            {isPast
              ? "Nothing happened on this day."
              : "Nothing on this day yet — every time is open to customers."}
          </p>
        ) : null}

        {pending.length > 0 ? (
          <Section title="Pending" count={pending.length} tone="pending">
            {pending.map((b) => (
              <li key={b.id} className="rounded-xl border border-gold-500/30 bg-cream-50 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink-900">{b.name}</p>
                    <TopicLine notes={b.notes} />
                  </div>
                  <button
                    type="button"
                    onClick={() => focusBooking(b.id)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-maroon-800 px-2.5 py-1 text-[0.6rem] font-medium uppercase tracking-[0.12em] text-cream-50 transition hover:bg-maroon-700"
                  >
                    Answer <IconArrowRight className="h-3 w-3" />
                  </button>
                </div>
                <p className="mt-1.5 flex flex-wrap gap-1">
                  {preferredTimesOf(b).map((t, i) => (
                    <span
                      key={t}
                      className="rounded-full bg-gold-500/15 px-2 py-0.5 text-[0.62rem] font-medium text-cocoa-900"
                    >
                      {i + 1}. {to12h(t)}
                    </span>
                  ))}
                </p>
              </li>
            ))}
          </Section>
        ) : null}

        {approved.length > 0 ? (
          <Section title="Approved" count={approved.length} tone="confirmed">
            {approved.map((b) => (
              <li key={b.id} className="rounded-xl border border-emerald-600/20 bg-cream-50 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink-900">{b.name}</p>
                    <TopicLine notes={b.notes} />
                  </div>
                  <p className="shrink-0 text-xs font-medium text-emerald-800">
                    {formatTime(b.scheduled_at)}
                  </p>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.65rem]">
                  {b.meeting_link ? (
                    <a
                      href={b.meeting_link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="max-w-full truncate text-maroon-800 underline"
                    >
                      Meeting link
                    </a>
                  ) : null}
                  <a
                    href={googleCalendarUrl(b)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-ink-400 transition hover:text-maroon-800"
                  >
                    Add to Google Calendar
                    <IconArrowUpRight className="h-3 w-3" />
                  </a>
                  <button
                    type="button"
                    onClick={() => focusBooking(b.id)}
                    className="text-ink-400 underline transition hover:text-maroon-800"
                  >
                    View
                  </button>
                </div>
              </li>
            ))}
          </Section>
        ) : null}

        {blocks.length > 0 ? (
          <Section title={whole ? "Closed all day" : "Blocked"} count={whole ? null : slots.length} tone="blocked">
            <li className="rounded-xl border border-cocoa-700/12 bg-cream-50 p-3">
              {blocks[0]?.reason ? (
                <p className="text-xs text-ink-700">{blocks[0].reason}</p>
              ) : null}
              <div className={cn("flex flex-wrap gap-1.5", blocks[0]?.reason && "mt-2")}>
                {(whole ? [whole] : slots).map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => onReopen(b.id)}
                    title="Reopen"
                    className="inline-flex items-center gap-1 rounded-full border border-cocoa-700/15 bg-white px-2.5 py-1 text-[0.6rem] font-semibold uppercase tracking-[0.12em] text-cocoa-700 transition hover:border-maroon-700 hover:text-maroon-800"
                  >
                    <IconClose className="h-3 w-3" />
                    {b.time === null ? "Reopen day" : to12h(b.time)}
                  </button>
                ))}
              </div>
            </li>
          </Section>
        ) : null}

        {closed.length > 0 ? (
          <Section title="Rejected or expired" count={closed.length} tone="closed">
            {closed.map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-2 rounded-xl bg-bone-100/70 px-3 py-2">
                <p className="min-w-0 truncate text-xs text-ink-700">{b.name}</p>
                <span className="shrink-0 text-[0.6rem] font-semibold uppercase tracking-[0.14em] text-ink-400">
                  {hasLapsed(b) ? "Expired" : b.status === "rejected" ? "Rejected" : b.status}
                </span>
              </li>
            ))}
          </Section>
        ) : null}
      </div>
    </>
  );
}

function Section({
  title,
  count,
  tone,
  children,
}: {
  title: string;
  count: number | null;
  tone: "pending" | "confirmed" | "blocked" | "closed";
  children: React.ReactNode;
}) {
  return (
    <section>
      <p className="mb-1.5 flex items-center gap-1.5 text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-ink-400">
        <span className={cn("h-1.5 w-1.5 rounded-full", DOT[tone])} />
        {title}
        {count !== null ? <span className="text-ink-400/80">· {count}</span> : null}
      </p>
      <ul className="space-y-2">{children}</ul>
    </section>
  );
}

function TopicLine({ notes }: { notes?: string | null }) {
  const { topic } = splitTopic(notesWithoutPreferred(notes));
  if (!topic) return null;
  return <p className="truncate text-[0.68rem] text-maroon-800">{topic}</p>;
}

const DOT = {
  pending: "bg-amber-500",
  confirmed: "bg-emerald-500",
  blocked: "bg-cocoa-700",
  closed: "bg-ink-400/50",
} as const;

function Count({ tone, n }: { tone: "pending" | "confirmed"; n: number }) {
  return (
    <span
      className={cn(
        "inline-flex h-4 min-w-[1rem] items-center justify-center rounded px-1 text-[0.58rem] font-bold tabular-nums",
        tone === "pending" ? "bg-amber-100 text-amber-900" : "bg-emerald-100 text-emerald-900",
      )}
    >
      {n}
    </span>
  );
}

function LegendDot({
  tone,
  children,
}: {
  tone: "confirmed" | "pending" | "blocked";
  children: React.ReactNode;
}) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-ink-400">
      <span className={cn("h-1.5 w-1.5 rounded-full", DOT[tone])} />
      {children}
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
