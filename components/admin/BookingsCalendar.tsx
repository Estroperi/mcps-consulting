"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { BlockScheduleForm, reopenBlock, to12h } from "@/components/admin/ScheduleBlocker";
import { focusBooking } from "@/components/admin/BookingsList";
import type { Booking, ScheduleBlock } from "@/lib/db/store";
import {
  hasLapsed,
  notesWithoutPreferred,
  preferredTimesOf,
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
  IconCalendar,
  IconArrowRight,
  IconClock,
  IconCheck,
  IconLock,
} from "@/components/icons/Icon";
import { cn } from "@/lib/utils";

interface Props {
  bookings: Booking[];
  /** Time taken off the calendar — shown so the grid explains its own gaps. */
  blocks?: ScheduleBlock[];
}

/** Waiting on an answer — an expired request isn't. */
const waiting = (b: Booking) => b.status === "pending" && !hasLapsed(b);

/**
 * The bookings month, with the chosen day listed beside it.
 *
 * Reworked with the client's list of 10 October 2026:
 *
 *   - The month is narrower and the day list wider.
 *   - Each day says what's on it at a glance: a count of pending requests,
 *     of approved meetings, of blocked slots — and a day blocked whole is
 *     shaded with "Blocked whole day" written across its foot.
 *   - The day list shows only pending and approved requests; clicking one
 *     jumps to it in the list below, on its own tab.
 *   - Blocking time is done from the day itself — the Block Schedule
 *     button — with no date to pick and no reason to type. Blocked slots
 *     are reopened from the same form; a day blocked whole is reopened
 *     from the day list, and can't take more blocks until it is.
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
  const [selectedKey, setSelectedKey] = React.useState<string>(todayKey);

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
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-ink-400">
          <span className="inline-flex items-center gap-1.5 text-[0.62rem] uppercase tracking-[0.2em] text-ink-400">
            <IconClock className="h-3 w-3 text-maroon-800" />
            8:00 AM – 5:00 PM PHT
          </span>
          <Legend tone="pending">Pending</Legend>
          <Legend tone="confirmed">Approved</Legend>
          <Legend tone="blocked">Blocked</Legend>
        </div>
      </header>

      <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        {/* The month: a number and what's on the day. */}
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
            const blockedSlots = dayBlocks.filter((b) => b.time !== null).length;
            const confirmedCount = dayBookings.filter((b) => b.status === "confirmed").length;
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
                  closedAllDay ? ", blocked whole day" : blockedSlots ? `, ${blockedSlots} slots blocked` : ""
                }`}
                className={cn(
                  "relative flex min-h-[3.9rem] flex-col items-start bg-cream-50 p-1.5 text-left transition",
                  muted && "bg-bone-50/40",
                  closedAllDay && "bg-cocoa-900/[0.13]",
                  openable
                    ? "cursor-pointer hover:bg-cream-100 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-maroon-700"
                    : "cursor-default",
                  isSelected && !closedAllDay && "bg-maroon-50",
                  isSelected && "ring-2 ring-inset ring-maroon-700",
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
                {closedAllDay ? (
                  <span className="mt-auto w-full rounded-full bg-cocoa-900 px-1.5 py-0.5 text-center text-[0.5rem] font-semibold leading-[1.15] text-cream-50">
                    Blocked whole day
                  </span>
                ) : (
                  <span className="mt-auto flex flex-wrap items-center gap-1">
                    {pendingCount > 0 ? <Count tone="pending" n={pendingCount} /> : null}
                    {confirmedCount > 0 ? <Count tone="confirmed" n={confirmedCount} /> : null}
                    {blockedSlots > 0 ? <Count tone="blocked" n={blockedSlots} /> : null}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* The chosen day. On a wide screen it sits beside the month and
            scrolls within the month's height. */}
        <div className="relative min-h-[18rem]">
          <aside className="flex flex-col overflow-hidden rounded-2xl border border-cocoa-700/10 bg-bone-50 lg:absolute lg:inset-0">
            <DayPanel
              key={selectedKey}
              day={selectedKey}
              todayKey={todayKey}
              bookings={byDay.get(selectedKey) ?? []}
              allBookings={bookings}
              blocks={blocksByDay.get(selectedKey) ?? []}
            />
          </aside>
        </div>
      </div>
    </article>
  );
}

/* ─── The day panel ──────────────────────────────────────────────────── */

function DayPanel({
  day,
  todayKey,
  bookings,
  allBookings,
  blocks,
}: {
  day: string;
  todayKey: string;
  bookings: Booking[];
  allBookings: Booking[];
  blocks: ScheduleBlock[];
}) {
  const router = useRouter();
  const [blocking, setBlocking] = React.useState(false);
  const [flash, setFlash] = React.useState<string | null>(null);
  const [reopening, setReopening] = React.useState(false);

  const isPast = day < todayKey;
  const whole = blocks.find((b) => b.time === null);
  const pending = bookings.filter(waiting);
  const approved = bookings.filter((b) => b.status === "confirmed");

  async function reopenDay() {
    if (!whole) return;
    setReopening(true);
    await reopenBlock(whole.id);
    router.refresh();
    setReopening(false);
    setFlash("Day reopened.");
  }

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
        {!isPast ? (
          <div className="flex shrink-0 items-center gap-1.5">
            {whole ? (
              <button
                type="button"
                onClick={reopenDay}
                disabled={reopening}
                className="inline-flex items-center gap-1 rounded-full bg-cocoa-900 px-3 py-1.5 text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-cream-50 transition hover:bg-cocoa-700 disabled:opacity-50"
              >
                {reopening ? "Reopening…" : "Reopen day"}
              </button>
            ) : null}
            <button
              type="button"
              // A day closed whole takes nothing more until it's reopened.
              disabled={Boolean(whole)}
              onClick={() => setBlocking((v) => !v)}
              aria-pressed={blocking}
              title={whole ? "Reopen the day first" : undefined}
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-[0.65rem] font-semibold uppercase tracking-[0.12em] transition disabled:cursor-not-allowed disabled:opacity-40",
                blocking
                  ? "border-maroon-800 bg-maroon-800 text-cream-50"
                  : "border-cocoa-700/20 bg-white text-cocoa-700 hover:border-maroon-700 hover:text-maroon-800",
              )}
            >
              <IconLock className="h-3 w-3" />
              Block Schedule
            </button>
          </div>
        ) : null}
      </header>

      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-3">
        {flash ? (
          <p className="inline-flex items-center gap-1.5 rounded-full bg-maroon-50 px-3 py-1.5 text-xs font-medium text-maroon-800">
            <IconCheck className="h-3.5 w-3.5" />
            {flash}
          </p>
        ) : null}

        <AnimatePresence initial={false}>
          {blocking && !whole ? (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="rounded-2xl border border-cocoa-700/12 bg-white/70 p-3">
                <p className="mb-2 text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-ink-400">
                  Block Schedule
                </p>
                <BlockScheduleForm
                  date={day}
                  bookings={allBookings}
                  blocks={blocks}
                  onDone={(m) => {
                    setFlash(m);
                    setBlocking(false);
                  }}
                  onCancel={() => setBlocking(false)}
                />
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>

        {whole ? (
          <p className="rounded-2xl bg-cocoa-900/[0.08] px-3 py-2.5 text-xs text-cocoa-700">
            <span className="font-semibold text-ink-900">Blocked whole day.</span> Customers
            can&rsquo;t book it. Reopen the day to block only certain slots instead.
          </p>
        ) : null}

        {pending.length === 0 && approved.length === 0 ? (
          <p className="text-xs text-ink-400">
            No pending or approved bookings on this day.
          </p>
        ) : null}

        {pending.length > 0 ? (
          <Section title="Pending" count={pending.length} tone="pending">
            {pending.map((b) => (
              <Item key={b.id} booking={b} tone="pending" />
            ))}
          </Section>
        ) : null}

        {approved.length > 0 ? (
          <Section title="Approved" count={approved.length} tone="confirmed">
            {approved.map((b) => (
              <Item key={b.id} booking={b} tone="confirmed" />
            ))}
          </Section>
        ) : null}
      </div>
    </>
  );
}

/** One request; clicking it opens it in the list below, on its own tab. */
function Item({ booking, tone }: { booking: Booking; tone: "pending" | "confirmed" }) {
  const { topic } = splitTopic(notesWithoutPreferred(booking.notes));
  return (
    <li>
      <button
        type="button"
        onClick={() => focusBooking(booking.id, tone === "pending" ? "pending" : "approved")}
        className={cn(
          "group block w-full rounded-xl border bg-cream-50 p-3 text-left transition hover:shadow-soft",
          tone === "pending"
            ? "border-amber-300/70 hover:border-amber-500"
            : "border-emerald-600/25 hover:border-emerald-600/60",
        )}
      >
        <span className="flex items-start justify-between gap-2">
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium text-ink-900">{booking.name}</span>
            {topic ? (
              <span className="block truncate text-[0.68rem] text-maroon-800">{topic}</span>
            ) : null}
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-ink-400 transition group-hover:text-maroon-800">
            {tone === "pending" ? "Answer" : "View"}
            <IconArrowRight className="h-3 w-3" />
          </span>
        </span>
        <span className="mt-1.5 flex flex-wrap gap-1">
          {tone === "pending" ? (
            preferredTimesOf(booking).map((t, i) => (
              <span
                key={t}
                className="rounded-full bg-amber-100 px-2 py-0.5 text-[0.62rem] font-semibold text-amber-950"
              >
                {i + 1}. {to12h(t)}
              </span>
            ))
          ) : (
            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[0.62rem] font-semibold text-emerald-900">
              {formatManila(booking.scheduled_at, { hour: "numeric", minute: "2-digit" })}
            </span>
          )}
        </span>
      </button>
    </li>
  );
}

function Section({
  title,
  count,
  tone,
  children,
}: {
  title: string;
  count: number;
  tone: "pending" | "confirmed";
  children: React.ReactNode;
}) {
  return (
    <section>
      <p className="mb-1.5 flex items-center gap-1.5 text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-ink-400">
        <span className={cn("h-2 w-2 rounded-full", DOT[tone])} />
        {title}
        <span className="text-ink-400/80">· {count}</span>
      </p>
      <ul className="space-y-2">{children}</ul>
    </section>
  );
}

const DOT = {
  pending: "bg-amber-500",
  confirmed: "bg-emerald-600",
  blocked: "bg-cocoa-900",
} as const;

/** A day's count, loud enough to read from the month at a glance. */
function Count({ tone, n }: { tone: "pending" | "confirmed" | "blocked"; n: number }) {
  return (
    <span
      title={tone === "pending" ? "Pending" : tone === "confirmed" ? "Approved" : "Slots blocked"}
      className={cn(
        "inline-flex h-[1.15rem] min-w-[1.15rem] items-center justify-center rounded-full px-1 text-[0.62rem] font-bold tabular-nums shadow-sm",
        tone === "pending"
          ? "bg-amber-400 text-amber-950"
          : tone === "confirmed"
            ? "bg-emerald-600 text-white"
            : "bg-cocoa-900 text-cream-50",
      )}
    >
      {n}
    </span>
  );
}

function Legend({
  tone,
  children,
}: {
  tone: "confirmed" | "pending" | "blocked";
  children: React.ReactNode;
}) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-ink-400">
      <span className={cn("h-2.5 w-2.5 rounded-full", DOT[tone])} />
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
