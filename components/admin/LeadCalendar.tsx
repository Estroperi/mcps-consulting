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
import { IconChevronLeft, IconChevronRight } from "@/components/icons/Icon";
import { SESSION_HOURS, hourLabel } from "@/components/admin/ScheduleDrawer";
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

/**
 * The engagement's own calendar, sized for the column beside the Session
 * Tracker (client, 10 October 2026): as wide as the "Date started" card
 * above it, each day a number with a coloured dot per session.
 *
 * Colour means something different here than on the bookings console, on
 * purpose. There, colour answers "is this session approved?" — a question
 * about the request. Here it answers "did it happen?" — a question about
 * delivery, which is what a project lead is actually tracking.
 *
 * Clicking a day lists its sessions and offers the next unscheduled one a
 * time. Days already gone are greyed like the neighbouring months' days.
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
  const monthLabel = cursor.toLocaleString("en-US", { month: "long", year: "numeric" });

  // Which session a click on an empty day would book: the next one in the
  // plan without a date.
  const nextToBook =
    requiredNextBooking(meetings) ?? deliveryOrder(meetings).find((m) => !m.scheduledAt) ?? null;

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
      const res = await fetch(`/api/admin/project-leads/${leadId}/meetings/${nextToBook.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "schedule", scheduledAt }),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string };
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
    <article className="card overflow-hidden p-4">
      <header className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => move(-1)}
          aria-label="Previous month"
          className="grid h-7 w-7 place-items-center rounded-full border border-cocoa-700/10 bg-bone-50 text-ink-900 transition hover:border-maroon-700/40"
        >
          <IconChevronLeft className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => {
            setCursor(manilaMonthStart());
            setSelectedKey(null);
          }}
          title="Back to this month"
          className="font-display text-base text-ink-900"
        >
          {monthLabel}
        </button>
        <button
          type="button"
          onClick={() => move(1)}
          aria-label="Next month"
          className="grid h-7 w-7 place-items-center rounded-full border border-cocoa-700/10 bg-bone-50 text-ink-900 transition hover:border-maroon-700/40"
        >
          <IconChevronRight className="h-3.5 w-3.5" />
        </button>
      </header>

      <div className="mt-3 grid grid-cols-7 gap-px overflow-hidden rounded-xl bg-cocoa-700/10">
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
          <div key={i} className="bg-bone-50 py-1 text-center text-[0.58rem] font-semibold text-ink-400">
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
          const bookable = Boolean(nextToBook) && !past;
          const clickable = dayMeetings.length > 0 || bookable;
          const muted = !isCurrentMonth || past;

          return (
            <button
              key={i}
              type="button"
              disabled={!clickable}
              onClick={() => setSelectedKey(isSelected ? null : k)}
              aria-label={`${cell.date.toDateString()}${dayMeetings.length ? `, ${dayMeetings.length} session(s)` : ""}`}
              className={cn(
                "flex h-10 flex-col items-center justify-start bg-cream-50 pt-1 transition",
                muted && "bg-bone-50/40",
                clickable
                  ? "cursor-pointer hover:bg-cream-100 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-maroon-700"
                  : "cursor-default",
                isSelected && "bg-maroon-50 ring-2 ring-inset ring-maroon-700",
              )}
            >
              <span
                className={cn(
                  "grid h-5 w-5 place-items-center rounded-full text-[0.68rem] font-medium",
                  muted ? "text-ink-400/60" : "text-ink-900",
                  isToday && "bg-maroon-800 text-cream-50",
                )}
              >
                {cell.date.getDate()}
              </span>
              {dayMeetings.length ? (
                <span className="mt-0.5 flex gap-0.5">
                  {dayMeetings.slice(0, 3).map((m) => (
                    <span key={m.id} className={cn("h-1.5 w-1.5 rounded-full", TONE[meetingTone(m)].dot)} />
                  ))}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
        <Legend tone="booked">Booked</Legend>
        <Legend tone="present">{ATTENDANCE_LABEL.present}</Legend>
        <Legend tone="no_show">{ATTENDANCE_LABEL.no_show}</Legend>
      </div>

      {error ? <p className="mt-2 text-xs text-maroon-800">{error}</p> : null}

      <AnimatePresence mode="wait">
        {selectedKey ? (
          <motion.div
            key={selectedKey}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-3 rounded-xl border border-cocoa-700/12 bg-bone-50/60 p-3">
              <p className="text-[0.6rem] font-semibold uppercase tracking-[0.18em] text-ink-400">
                {formatManila(manilaInstant(selectedKey) ?? selectedKey, {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                })}
              </p>

              {selectedMeetings.length > 0 ? (
                <ul className="mt-2 space-y-1.5">
                  {selectedMeetings.map((m) => (
                    <li key={m.id} className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[0.55rem] font-bold uppercase tracking-[0.12em]",
                          TONE[meetingTone(m)].chip,
                        )}
                      >
                        {TONE[meetingTone(m)].label}
                      </span>
                      <span className="text-ink-900">{meetingLabel(m)}</span>
                      <span className="text-ink-400">{formatTime(m.scheduledAt!)}</span>
                    </li>
                  ))}
                </ul>
              ) : null}

              {nextToBook && selectedKey >= todayKey ? (
                <div className="mt-2.5 border-t border-cocoa-700/10 pt-2.5">
                  <p className="text-xs text-ink-900">
                    Set a time for <span className="font-semibold">{meetingLabel(nextToBook)}</span>
                  </p>
                  <div className="mt-2 grid grid-cols-4 gap-1">
                    {SESSION_HOURS.map((h) => {
                      const gone = (manilaInstant(selectedKey, `${h}:00`)?.getTime() ?? 0) <= Date.now();
                      const clash = takenOnSelected.has(h);
                      return (
                        <button
                          key={h}
                          type="button"
                          aria-pressed={pickedHour === h}
                          disabled={busy || clash || gone}
                          onClick={() => setPickedHour(pickedHour === h ? null : h)}
                          title={gone ? "This time has already passed" : undefined}
                          className={cn(
                            "rounded-md border px-1 py-1 text-[0.62rem] transition",
                            clash
                              ? "cursor-not-allowed border-cocoa-700/10 text-ink-400/50 line-through"
                              : gone
                                ? "cursor-not-allowed border-cocoa-700/10 text-ink-400/50"
                                : pickedHour === h
                                  ? "border-maroon-800 bg-maroon-800 text-cream-50"
                                  : "border-cocoa-700/20 text-ink-900 hover:border-maroon-700",
                          )}
                        >
                          {hourLabel(h)}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-2 flex justify-end">
                    <button
                      type="button"
                      onClick={() => pickedHour !== null && schedule(selectedKey, pickedHour)}
                      disabled={busy || pickedHour === null}
                      className="rounded-full bg-maroon-800 px-3.5 py-1.5 text-xs font-semibold text-cream-50 transition hover:bg-maroon-700 disabled:opacity-40"
                    >
                      {busy ? "Saving…" : "Confirm"}
                    </button>
                  </div>
                </div>
              ) : selectedMeetings.length === 0 ? (
                <p className="mt-2 text-xs text-ink-400">Every session in the plan already has a date.</p>
              ) : null}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </article>
  );
}

/* ─── Tones ──────────────────────────────────────────────────────────── */

const TONE: Record<ReturnType<typeof meetingTone>, { chip: string; dot: string; label: string }> = {
  booked: { chip: "bg-sky-100 text-sky-900", dot: "bg-sky-500", label: "Booked" },
  present: { chip: "bg-emerald-100 text-emerald-900", dot: "bg-emerald-500", label: ATTENDANCE_LABEL.present },
  no_show: { chip: "bg-rose-100 text-rose-900", dot: "bg-rose-500", label: ATTENDANCE_LABEL.no_show },
  unscheduled: { chip: "bg-bone-100 text-ink-400", dot: "bg-cocoa-400", label: "Unscheduled" },
};

function Legend({ tone, children }: { tone: "booked" | "present" | "no_show"; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 text-[0.58rem] uppercase tracking-[0.14em] text-ink-400">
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

/** A session's time on Manila's clock, the day it was booked in. */
function formatTime(iso: string) {
  return formatManila(iso, { hour: "numeric", minute: "2-digit" }, "en-PH");
}
