"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import type { Meeting } from "@/lib/db/store";
import { meetingLabel } from "@/lib/meetings";
import {
  IconCalendar,
  IconChevronLeft,
  IconChevronRight,
  IconClose,
} from "@/components/icons/Icon";
import {
  cellYmd,
  formatManila,
  manilaHHMM,
  manilaInstant,
  manilaMonthStart,
  manilaYmd,
} from "@/lib/time/manila";

/** The coach's working hours, as the engagement calendar offers them. */
export const SESSION_HOURS = [8, 9, 10, 11, 13, 14, 15, 16];

export function hourLabel(h: number) {
  return h > 12 ? `${h - 12}:00 PM` : h === 12 ? "12:00 PM" : `${h}:00 AM`;
}

/**
 * A calendar that slides in at the side, for one session.
 *
 * The client asked (9 October 2026) for each "Set a schedule first" in the
 * Session Tracker to be clickable and to pop a calendar up beside it for
 * that session — rather than the admin scrolling to the engagement
 * calendar, which only ever books the next session in order. A date, a
 * time, Confirm. Portalled to the page body: the tracker sits inside an
 * animated (transformed) card, where a fixed panel would be placed
 * relative to the card instead of the window.
 */
export function ScheduleDrawer({
  leadId,
  meeting,
  meetings,
  onClose,
}: {
  leadId: string;
  meeting: Meeting;
  /** The whole plan — so the calendar shows the other sessions' days. */
  meetings: Meeting[];
  onClose: () => void;
}) {
  const router = useRouter();
  const todayKey = manilaYmd();
  const [day, setDay] = React.useState<string | null>(
    meeting.scheduledAt ? manilaYmd(meeting.scheduledAt) : null,
  );
  const [hour, setHour] = React.useState<number | null>(
    meeting.scheduledAt ? Number(manilaHHMM(meeting.scheduledAt).slice(0, 2)) : null,
  );
  const [cursor, setCursor] = React.useState(() => {
    if (!meeting.scheduledAt) return manilaMonthStart();
    const [y, m] = manilaYmd(meeting.scheduledAt).split("-").map(Number);
    return new Date(y, m - 1, 1);
  });
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => setMounted(true), []);
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // The engagement's other sessions, by day — dotted on the grid, and
  // their hours taken on that day.
  const others = React.useMemo(() => {
    const map = new Map<string, number[]>();
    for (const m of meetings) {
      if (!m.scheduledAt || m.id === meeting.id) continue;
      const k = manilaYmd(m.scheduledAt);
      map.set(k, [...(map.get(k) ?? []), Number(manilaHHMM(m.scheduledAt).slice(0, 2))]);
    }
    return map;
  }, [meetings, meeting.id]);

  const grid = React.useMemo(() => buildMonthGrid(cursor), [cursor]);
  const monthLabel = cursor.toLocaleString("en-US", { month: "long", year: "numeric" });

  function move(months: number) {
    const next = new Date(cursor);
    next.setMonth(next.getMonth() + months);
    setCursor(next);
  }

  async function confirm() {
    if (!pickedOk || !day || hour === null) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/project-leads/${leadId}/meetings/${meeting.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "schedule",
          scheduledAt: `${day}T${String(hour).padStart(2, "0")}:00:00+08:00`,
        }),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string };
      if (!res.ok || !j.ok) {
        setError(j.message ?? "Couldn't set that schedule.");
        return;
      }
      router.refresh();
      onClose();
    } catch {
      setError("Network error.");
    } finally {
      setBusy(false);
    }
  }

  if (!mounted) return null;

  const taken = new Set(day ? others.get(day) ?? [] : []);
  // A time picked on one day may be gone or taken on the next one clicked.
  const pickedOk =
    day !== null &&
    hour !== null &&
    !taken.has(hour) &&
    (manilaInstant(day, `${hour}:00`)?.getTime() ?? 0) > Date.now();

  return createPortal(
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label={`Set a schedule for ${meetingLabel(meeting)}`}>
      <motion.button
        type="button"
        aria-label="Close"
        onClick={onClose}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="absolute inset-0 h-full w-full cursor-default bg-cocoa-900/25"
      />
      <motion.aside
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        transition={{ type: "spring", stiffness: 380, damping: 36 }}
        className="absolute inset-y-0 right-0 flex w-full max-w-[24rem] flex-col bg-cream-50 shadow-2xl"
      >
        <header className="flex items-start justify-between gap-3 border-b border-cocoa-700/10 px-5 py-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[0.62rem] font-semibold uppercase tracking-[0.2em] text-maroon-800">
              <IconCalendar className="h-3.5 w-3.5" />
              {meeting.scheduledAt ? "Change the schedule" : "Set a schedule"}
            </p>
            <h3 className="mt-1 font-display text-xl text-ink-900">{meetingLabel(meeting)}</h3>
            <p className="mt-0.5 text-xs text-ink-400">Pick a date, then a time · PHT</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-ink-400 transition hover:bg-bone-100 hover:text-ink-900"
          >
            <IconClose className="h-4 w-4" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => move(-1)}
              aria-label="Previous month"
              className="grid h-8 w-8 place-items-center rounded-full border border-cocoa-700/10 bg-bone-50 transition hover:border-maroon-700/40"
            >
              <IconChevronLeft className="h-4 w-4" />
            </button>
            <p className="font-display text-lg text-ink-900">{monthLabel}</p>
            <button
              type="button"
              onClick={() => move(1)}
              aria-label="Next month"
              className="grid h-8 w-8 place-items-center rounded-full border border-cocoa-700/10 bg-bone-50 transition hover:border-maroon-700/40"
            >
              <IconChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 grid grid-cols-7 gap-1 text-center">
            {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
              <span key={i} className="py-1 text-[0.6rem] font-semibold uppercase tracking-[0.14em] text-ink-400">
                {d}
              </span>
            ))}
            {grid.map((cell, i) => {
              const k = cellYmd(cell.date);
              const inMonth = cell.date.getMonth() === cursor.getMonth();
              const past = k < todayKey;
              const on = k === day;
              const busyDay = others.has(k);
              return (
                <button
                  key={i}
                  type="button"
                  disabled={past}
                  onClick={() => {
                    setDay(k);
                    setError(null);
                  }}
                  aria-pressed={on}
                  className={cn(
                    "relative grid h-9 place-items-center rounded-xl text-xs transition",
                    on
                      ? "bg-maroon-800 font-semibold text-cream-50"
                      : past
                        ? "cursor-not-allowed text-ink-400/40"
                        : inMonth
                          ? "text-ink-900 hover:bg-maroon-50"
                          : "text-ink-400/70 hover:bg-maroon-50",
                    k === todayKey && !on && "ring-1 ring-inset ring-maroon-700/50",
                  )}
                >
                  {cell.date.getDate()}
                  {busyDay ? (
                    <span
                      className={cn(
                        "absolute bottom-1 h-1 w-1 rounded-full",
                        on ? "bg-cream-50" : "bg-sky-500",
                      )}
                    />
                  ) : null}
                </button>
              );
            })}
          </div>
          <p className="mt-2 inline-flex items-center gap-1.5 text-[0.62rem] text-ink-400">
            <span className="h-1 w-1 rounded-full bg-sky-500" /> Another session of this project
          </p>

          <div className="mt-5 border-t border-cocoa-700/10 pt-4">
            <p className="text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-ink-400">
              {day
                ? formatManila(manilaInstant(day) ?? day, { weekday: "long", month: "long", day: "numeric" })
                : "Pick a date first"}
            </p>
            <div className="mt-2 grid grid-cols-4 gap-1.5">
              {SESSION_HOURS.map((h) => {
                const gone = day
                  ? (manilaInstant(day, `${h}:00`)?.getTime() ?? 0) <= Date.now()
                  : false;
                const clash = taken.has(h);
                return (
                  <button
                    key={h}
                    type="button"
                    disabled={!day || gone || clash || busy}
                    onClick={() => setHour(hour === h ? null : h)}
                    aria-pressed={hour === h}
                    title={clash ? "Another session of this project is at this time" : gone ? "Already passed" : undefined}
                    className={cn(
                      "rounded-full border px-2 py-1.5 text-[0.7rem] transition disabled:cursor-not-allowed",
                      hour === h && day && !gone && !clash
                        ? "border-maroon-800 bg-maroon-800 text-cream-50"
                        : clash
                          ? "border-cocoa-700/10 text-ink-400/50 line-through"
                          : "border-cocoa-700/20 text-ink-900 hover:border-maroon-700 disabled:opacity-40",
                    )}
                  >
                    {hourLabel(h)}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <footer className="border-t border-cocoa-700/10 px-5 py-4">
          {error ? <p className="mb-2 text-xs text-maroon-800">{error}</p> : null}
          <p className="mb-3 text-xs text-ink-700">
            {pickedOk && day && hour !== null
              ? `${meetingLabel(meeting)} · ${formatManila(manilaInstant(day) ?? day, {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                })} · ${hourLabel(hour)}`
              : "No date and time picked yet."}
          </p>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="btn-ghost">
              Cancel
            </button>
            <button
              type="button"
              onClick={confirm}
              disabled={busy || !pickedOk}
              className="btn-primary disabled:pointer-events-none disabled:opacity-40"
            >
              {busy ? "Saving…" : "Confirm"}
            </button>
          </div>
        </footer>
      </motion.aside>
    </div>,
    document.body,
  );
}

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
