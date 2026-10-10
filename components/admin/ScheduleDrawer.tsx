"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import type { Meeting } from "@/lib/db/store";
import { meetingLabel } from "@/lib/meetings";
import { IconChevronLeft, IconChevronRight, IconClose } from "@/components/icons/Icon";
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

const W = 296;

/**
 * A pop-up calendar for one session's date and time.
 *
 * The client asked (9 October 2026) for each "Set a schedule first" in the
 * Session Tracker to be clickable, and then (10 October) for it to open as
 * a pop-up calendar, like a date picker, rather than a panel at the side:
 * it opens against the button that was clicked — a month, then the
 * session times for the picked day, then Set. Drawn into the page body: the
 * tracker sits inside an animated (transformed) card, where a fixed panel
 * would be placed relative to the card instead of the window.
 */
export function SchedulePopover({
  leadId,
  meeting,
  meetings,
  anchor,
  onClose,
}: {
  leadId: string;
  meeting: Meeting;
  /** The whole plan — so the calendar marks the other sessions' days. */
  meetings: Meeting[];
  /** Where the clicked button is on screen. */
  anchor: DOMRect | null;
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
  const panel = React.useRef<HTMLDivElement>(null);
  const [pos, setPos] = React.useState<{ top: number; left: number } | null>(null);

  React.useEffect(() => setMounted(true), []);
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Below the button, its right edges lined up; above it when there's no
  // room underneath; always inside the window.
  React.useLayoutEffect(() => {
    if (!mounted) return;
    const h = panel.current?.offsetHeight ?? 380;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (!anchor || vw < 480) {
      setPos({ top: Math.max(12, (vh - h) / 2), left: Math.max(12, (vw - W) / 2) });
      return;
    }
    const left = Math.min(Math.max(12, anchor.right - W), vw - W - 12);
    const below = anchor.bottom + 8;
    const top = below + h > vh - 12 ? Math.max(12, anchor.top - h - 8) : below;
    setPos({ top, left });
  }, [mounted, anchor, day]);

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
  const taken = new Set(day ? others.get(day) ?? [] : []);
  // A time picked on one day may be gone or taken on the next one clicked.
  const pickedOk =
    day !== null &&
    hour !== null &&
    !taken.has(hour) &&
    (manilaInstant(day, `${hour}:00`)?.getTime() ?? 0) > Date.now();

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

  return createPortal(
    <div className="fixed inset-0 z-[60]" onMouseDown={onClose}>
      <motion.div
        ref={panel}
        role="dialog"
        aria-label={`Set a schedule for ${meetingLabel(meeting)}`}
        onMouseDown={(e) => e.stopPropagation()}
        initial={{ opacity: 0, y: -4, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.14 }}
        style={{ width: W, top: pos?.top ?? -9999, left: pos?.left ?? -9999 }}
        className="absolute rounded-2xl border border-cocoa-700/15 bg-cream-50 p-3 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <div className="min-w-0">
            <p className="truncate text-[0.6rem] font-semibold uppercase tracking-[0.18em] text-maroon-800">
              {meetingLabel(meeting)}
            </p>
            <p className="font-display text-base text-ink-900">{monthLabel}</p>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => move(-1)}
              aria-label="Previous month"
              className="grid h-7 w-7 place-items-center rounded-full text-ink-700 transition hover:bg-bone-100"
            >
              <IconChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => move(1)}
              aria-label="Next month"
              className="grid h-7 w-7 place-items-center rounded-full text-ink-700 transition hover:bg-bone-100"
            >
              <IconChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="grid h-7 w-7 place-items-center rounded-full text-ink-400 transition hover:bg-bone-100 hover:text-ink-900"
            >
              <IconClose className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="mt-2 grid grid-cols-7 text-center">
          {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
            <span key={d} className="py-1 text-[0.62rem] font-semibold text-ink-400">
              {d}
            </span>
          ))}
          {grid.map((cell, i) => {
            const k = cellYmd(cell.date);
            const inMonth = cell.date.getMonth() === cursor.getMonth();
            const past = k < todayKey;
            const on = k === day;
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
                  "relative mx-auto grid h-8 w-8 place-items-center rounded-lg text-xs transition",
                  on
                    ? "bg-maroon-800 font-semibold text-cream-50"
                    : past
                      ? "cursor-not-allowed text-ink-400/35"
                      : inMonth
                        ? "font-medium text-ink-900 hover:bg-maroon-50"
                        : "text-ink-400/70 hover:bg-maroon-50",
                  k === todayKey && !on && "ring-1 ring-inset ring-maroon-700/60",
                )}
              >
                {cell.date.getDate()}
                {others.has(k) ? (
                  <span
                    className={cn(
                      "absolute bottom-0.5 h-1 w-1 rounded-full",
                      on ? "bg-cream-50" : "bg-sky-500",
                    )}
                  />
                ) : null}
              </button>
            );
          })}
        </div>

        {day ? (
          <div className="mt-2 border-t border-cocoa-700/10 pt-2">
            <p className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-ink-400">
              {formatManila(manilaInstant(day) ?? day, { weekday: "short", month: "short", day: "numeric" })} · time
            </p>
            <div className="mt-1.5 grid grid-cols-4 gap-1">
              {SESSION_HOURS.map((h) => {
                const gone = (manilaInstant(day, `${h}:00`)?.getTime() ?? 0) <= Date.now();
                const clash = taken.has(h);
                return (
                  <button
                    key={h}
                    type="button"
                    disabled={gone || clash || busy}
                    onClick={() => setHour(hour === h ? null : h)}
                    aria-pressed={hour === h}
                    title={clash ? "Another session of this project is at this time" : gone ? "Already passed" : undefined}
                    className={cn(
                      "rounded-md border px-1 py-1 text-[0.65rem] font-medium transition disabled:cursor-not-allowed",
                      hour === h && !gone && !clash
                        ? "border-maroon-800 bg-maroon-800 text-cream-50"
                        : clash
                          ? "border-cocoa-700/10 text-ink-400/50 line-through"
                          : "border-cocoa-700/15 text-ink-900 hover:border-maroon-700 disabled:opacity-40",
                    )}
                  >
                    {hourLabel(h)}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {error ? <p className="mt-2 text-[0.7rem] text-maroon-800">{error}</p> : null}

        <div className="mt-2.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setDay(null);
              setHour(null);
            }}
            className="text-xs font-medium text-maroon-800 hover:underline"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={busy || !pickedOk}
            className="rounded-full bg-maroon-800 px-4 py-1.5 text-xs font-semibold text-cream-50 transition hover:bg-maroon-700 disabled:opacity-40"
          >
            {busy ? "Saving…" : "Set schedule"}
          </button>
        </div>
      </motion.div>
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
