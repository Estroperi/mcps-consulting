"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import type { Meeting } from "@/lib/db/store";
import {
  ATTENDANCE_LABEL,
  deliveryOrder,
  meetingLabel,
  meetingTone,
  requiredNextBooking,
} from "@/lib/meetings";
import {
  IconChevronLeft,
  IconChevronRight,
  IconClock,
} from "@/components/icons/Icon";
import {
  cellYmd,
  formatManila,
  manilaHHMM,
  manilaInstant,
  manilaMonthStart,
  manilaYmd,
} from "@/lib/time/manila";

type Props = {
  leadId: string;
  meetings: Meeting[];
};

/** Manila. Sessions are booked in the coach's working day, not the reader's. */
const TZ_OFFSET = "+08:00";
const HOURS = [8, 9, 10, 11, 13, 14, 15, 16];

/**
 * The engagement's own calendar.
 *
 * Colour means something different here than on the bookings console, on
 * purpose. There, colour answers "is this session approved?" — a question
 * about the request. Here it answers "did it happen?" — a question about
 * delivery, which is what a project lead is actually tracking. The two
 * views share their dates and nothing else, so a session that didn't push
 * through never leaks into
 * the booking calendar as a status it has no concept of.
 *
 * Days already gone are greyed like the neighbouring months' days, so it
 * is plain which dates a session can still be set on.
 */
export function LeadCalendar({ leadId, meetings }: Props) {
  const router = useRouter();
  const [cursor, setCursor] = React.useState(() => manilaMonthStart());
  const [selectedKey, setSelectedKey] = React.useState<string | null>(null);
  /* A time is picked first and saved on Confirm. Saving on the click
     itself turned a stray tap on the wrong hour into a booked session. */
  const [pickedHour, setPickedHour] = React.useState<number | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const byDay = React.useMemo(() => {
    const map = new Map<string, Meeting[]>();
    for (const m of meetings) {
      if (!m.scheduledAt) continue;
      const k = manilaYmd(m.scheduledAt);
      map.set(k, [...(map.get(k) ?? []), m]);
    }
    return map;
  }, [meetings]);

  const grid = React.useMemo(() => buildMonthGrid(cursor), [cursor]);
  const todayKey = manilaYmd();
  const monthLabel = cursor.toLocaleString("en-US", {
    month: "long",
    year: "numeric",
  });

  // Which session a click on an empty day would book. The plan is ordered,
  // so this is simply the next one without a date — the admin never has to
  // tell the system which meeting they meant.
  const nextToBook =
    requiredNextBooking(meetings) ??
    deliveryOrder(meetings).find((m) => !m.scheduledAt) ??
    null;

  const selectedMeetings = selectedKey ? byDay.get(selectedKey) ?? [] : [];

  React.useEffect(() => {
    setPickedHour(null);
  }, [selectedKey]);

  function move(months: number) {
    const next = new Date(cursor);
    next.setMonth(next.getMonth() + months);
    setCursor(next);
    setSelectedKey(null);
  }

  async function schedule(dayISO: string, hour: number) {
    if (!nextToBook) return;
    setBusy(true);
    setError(null);
    try {
      const scheduledAt = `${dayISO}T${String(hour).padStart(2, "0")}:00:00${TZ_OFFSET}`;
      const res = await fetch(
        `/api/admin/project-leads/${leadId}/meetings/${nextToBook.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "schedule", scheduledAt }),
        },
      );
      const j = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
      };
      if (!res.ok || !j.ok) {
        setError(j.message ?? "Couldn't set that time.");
        return;
      }
      setPickedHour(null);
      setSelectedKey(null);
      router.refresh();
    } catch {
      setError("Network error.");
    } finally {
      setBusy(false);
    }
  }

  const takenOnSelected = new Set(
    selectedMeetings
      .filter((m) => m.scheduledAt)
      .map((m) => Number(manilaHHMM(m.scheduledAt!).slice(0, 2))),
  );

  return (
    <article className="card overflow-hidden p-6 md:p-8">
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
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-[0.65rem] uppercase tracking-[0.22em] text-ink-400">
            <IconClock className="h-3 w-3 text-maroon-800" />
            8:00 AM – 5:00 PM PHT
          </span>
          <Legend tone="booked">Booked</Legend>
          <Legend tone="present">{ATTENDANCE_LABEL.present}</Legend>
          <Legend tone="no_show">{ATTENDANCE_LABEL.no_show}</Legend>
        </div>
      </header>

      <div className="mt-6 grid grid-cols-7 gap-px overflow-hidden rounded-2xl bg-cocoa-700/10">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <div
            key={d}
            className="bg-bone-50 py-2 text-center text-[0.6rem] font-semibold uppercase tracking-[0.18em] text-ink-400"
          >
            {d}
          </div>
        ))}

        {grid.map((cell, i) => {
          const k = cellYmd(cell.date);
          const dayMeetings = byDay.get(k) ?? [];
          const isCurrentMonth = cell.date.getMonth() === cursor.getMonth();
          const isToday = k === todayKey;
          const isSelected = k === selectedKey;
          const past = k < todayKey;
          // An empty past day can't be booked — a session cannot be
          // scheduled for a date that has already gone.
          const bookable = Boolean(nextToBook) && !past;
          const clickable = dayMeetings.length > 0 || bookable;
          // Gone days are greyed like the neighbouring months' days.
          const muted = !isCurrentMonth || past;

          return (
            <button
              key={i}
              type="button"
              disabled={!clickable}
              onClick={() => setSelectedKey(isSelected ? null : k)}
              className={cn(
                "relative min-h-[5.5rem] bg-cream-50 p-2 text-left transition",
                muted && "bg-bone-50/40",
                clickable
                  ? "cursor-pointer hover:bg-cream-100 hover:shadow-soft focus:outline-none focus:ring-2 focus:ring-inset focus:ring-maroon-700"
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

              <div className="mt-2 flex flex-col gap-1">
                {dayMeetings.slice(0, 2).map((m) => (
                  <span
                    key={m.id}
                    className={cn(
                      "block truncate rounded-md px-1.5 py-0.5 text-[0.62rem] font-medium",
                      TONE[meetingTone(m)].chip,
                    )}
                  >
                    {formatTime(m.scheduledAt!)} · {shortLabel(m)}
                  </span>
                ))}
                {dayMeetings.length > 2 ? (
                  <span className="block text-[0.62rem] text-ink-400">
                    +{dayMeetings.length - 2} more
                  </span>
                ) : null}
              </div>
            </button>
          );
        })}
      </div>

      {error ? <p className="mt-3 text-xs text-maroon-800">{error}</p> : null}

      <AnimatePresence mode="wait">
        {selectedKey ? (
          <motion.div
            key={selectedKey}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-5 rounded-2xl border border-cocoa-700/12 bg-bone-50/60 p-5">
              <p className="text-[0.65rem] font-semibold uppercase tracking-[0.22em] text-ink-400">
                {new Date(`${selectedKey}T00:00:00`).toLocaleDateString("en-PH", {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                })}
              </p>

              {selectedMeetings.length > 0 ? (
                <ul className="mt-3 space-y-2">
                  {selectedMeetings.map((m) => (
                    <li
                      key={m.id}
                      className="flex flex-wrap items-center gap-2 text-sm"
                    >
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-[0.6rem] font-bold uppercase tracking-[0.16em]",
                          TONE[meetingTone(m)].chip,
                        )}
                      >
                        {TONE[meetingTone(m)].label}
                      </span>
                      <span className="text-ink-900">{meetingLabel(m)}</span>
                      <span className="text-ink-400">
                        {formatTime(m.scheduledAt!)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}

              {/* Booking offers the next unscheduled session by name rather
                  than asking which one — the plan is ordered, so there is
                  only ever one right answer. */}
              {nextToBook && selectedKey >= todayKey ? (
                <div className="mt-4 border-t border-cocoa-700/10 pt-4">
                  <p className="text-sm text-ink-900">
                    Set a time for{" "}
                    <span className="font-semibold">
                      {meetingLabel(nextToBook)}
                    </span>
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {HOURS.map((h) => {
                      // Earlier today — a session can't be set in the past.
                      const gone =
                        (manilaInstant(selectedKey, `${h}:00`)?.getTime() ?? 0) <= Date.now();
                      return (
                      <button
                        key={h}
                        type="button"
                        aria-pressed={pickedHour === h}
                        disabled={busy || takenOnSelected.has(h) || gone}
                        onClick={() => setPickedHour(pickedHour === h ? null : h)}
                        title={gone ? "This time has already passed" : undefined}
                        className={cn(
                          "rounded-full border px-3 py-1.5 text-xs transition",
                          takenOnSelected.has(h)
                            ? "cursor-not-allowed border-cocoa-700/10 text-ink-400/50 line-through"
                            : gone
                            ? "cursor-not-allowed border-cocoa-700/10 text-ink-400/50"
                            : pickedHour === h
                              ? "border-maroon-800 bg-maroon-800 text-cream-50"
                              : "border-cocoa-700/20 text-ink-900 hover:border-maroon-700 hover:text-maroon-800",
                          busy && "opacity-40",
                        )}
                      >
                        {hourLabel(h)}
                      </button>
                      );
                    })}
                  </div>
                  <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
                    {pickedHour !== null ? (
                      <p className="mr-auto text-xs text-ink-400">
                        {meetingLabel(nextToBook)} at {hourLabel(pickedHour)}
                      </p>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => pickedHour !== null && schedule(selectedKey, pickedHour)}
                      disabled={busy || pickedHour === null}
                      className={cn(
                        "btn-primary",
                        (busy || pickedHour === null) && "pointer-events-none opacity-40",
                      )}
                    >
                      {busy ? "Saving…" : "Confirm"}
                    </button>
                  </div>
                </div>
              ) : selectedMeetings.length === 0 ? (
                <p className="mt-3 text-sm text-ink-400">
                  Every session in the plan already has a date.
                </p>
              ) : null}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </article>
  );
}

/* ─── Tones ──────────────────────────────────────────────────────────── */

const TONE: Record<
  ReturnType<typeof meetingTone>,
  { chip: string; dot: string; label: string }
> = {
  booked: {
    chip: "bg-sky-100 text-sky-900",
    dot: "bg-sky-500",
    label: "Booked",
  },
  present: {
    chip: "bg-emerald-100 text-emerald-900",
    dot: "bg-emerald-500",
    label: ATTENDANCE_LABEL.present,
  },
  no_show: {
    chip: "bg-rose-100 text-rose-900",
    dot: "bg-rose-500",
    label: ATTENDANCE_LABEL.no_show,
  },
  unscheduled: {
    chip: "bg-bone-100 text-ink-400",
    dot: "bg-cocoa-400",
    label: "Unscheduled",
  },
};

function Legend({
  tone,
  children,
}: {
  tone: "booked" | "present" | "no_show";
  children: React.ReactNode;
}) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[0.65rem] uppercase tracking-[0.18em] text-ink-400">
      <span className={cn("h-1.5 w-1.5 rounded-full", TONE[tone].dot)} />
      {children}
    </span>
  );
}

/* ─── helpers ────────────────────────────────────────────────────────── */

function buildMonthGrid(cursor: Date) {
  const first = new Date(cursor);
  first.setDate(1);
  const start = new Date(first);
  start.setDate(1 - first.getDay());
  const cells: Array<{ date: Date }> = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    cells.push({ date: d });
  }
  return cells;
}

function hourLabel(h: number) {
  return h > 12 ? `${h - 12}:00 PM` : h === 12 ? "12:00 PM" : `${h}:00 AM`;
}

/** A session's time on Manila's clock, the day it was booked in. */
function formatTime(iso: string) {
  return formatManila(iso, { hour: "numeric", minute: "2-digit" }, "en-PH");
}

/** Calendar cells are narrow — "3rd" reads where "3rd meeting" truncates. */
function shortLabel(m: Meeting): string {
  const full = meetingLabel(m);
  return full.replace(/\s*meeting$/i, "");
}
