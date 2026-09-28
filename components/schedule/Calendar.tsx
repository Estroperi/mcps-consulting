"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { IconChevronLeft, IconChevronRight } from "@/components/icons/Icon";
import { cellYmd, manilaMonthStart, manilaYmd } from "@/lib/time/manila";

interface CalendarProps {
  selected: Date | null;
  onSelect: (d: Date) => void;
  /** Optional callback to mark unavailable dates (e.g., past, weekends, blocked). */
  isDisabled?: (d: Date) => boolean;
}

/**
 * Google Calendar-style month grid. Pure controlled component — pass in
 * `selected` and `onSelect`. Past dates are auto-disabled; the parent
 * can supply additional `isDisabled` rules (e.g. weekends, fully-booked days).
 */
export function Calendar({ selected, onSelect, isDisabled }: CalendarProps) {
  const [view, setView] = React.useState(() =>
    selected ? startOfMonth(selected) : manilaMonthStart(),
  );

  // Today in Manila, where the sessions happen — not wherever the
  // customer's device happens to be set.
  const todayKey = manilaYmd();
  const firstWeekday = view.getDay(); // 0 = Sunday
  const daysInMonth = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();

  // Build 6×7 grid (Sun → Sat) with leading/trailing fillers from neighboring months.
  const cells: Array<{ date: Date; outside: boolean }> = [];
  // leading
  for (let i = 0; i < firstWeekday; i++) {
    const d = new Date(view.getFullYear(), view.getMonth(), -i);
    cells.unshift({ date: d, outside: true });
  }
  // current
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push({
      date: new Date(view.getFullYear(), view.getMonth(), day),
      outside: false,
    });
  }
  // trailing — fill until 42 cells (6 weeks)
  while (cells.length < 42) {
    const last = cells[cells.length - 1].date;
    cells.push({
      date: new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1),
      outside: true,
    });
  }

  function changeMonth(delta: number) {
    const next = new Date(view.getFullYear(), view.getMonth() + delta, 1);
    setView(next);
  }

  function defaultIsDisabled(d: Date): boolean {
    if (cellYmd(d) < todayKey) return true;
    if (isDisabled?.(d)) return true;
    return false;
  }

  return (
    <div className="rounded-3xl border border-ink-900/8 bg-blush-50 p-5 shadow-warm-glow sm:p-7">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-xl text-ink-900">
          {view.toLocaleString("en-US", { month: "long", year: "numeric" })}
        </h3>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => changeMonth(-1)}
            className="grid h-9 w-9 place-items-center rounded-full border border-ink-900/10 transition hover:border-maroon-700 hover:text-maroon-800"
          >
            <IconChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => changeMonth(1)}
            className="grid h-9 w-9 place-items-center rounded-full border border-ink-900/10 transition hover:border-maroon-700 hover:text-maroon-800"
          >
            <IconChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Day headers */}
      <div className="mt-5 grid grid-cols-7 text-center text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-ink-400">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <span key={d} className="py-2">
            {d}
          </span>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={`${view.getFullYear()}-${view.getMonth()}`}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.25 }}
          className="grid grid-cols-7 gap-1"
        >
          {cells.map(({ date, outside }, i) => {
            const isToday = cellYmd(date) === todayKey;
            const isSelected = selected ? sameDay(date, selected) : false;
            const disabled = defaultIsDisabled(date);

            return (
              <button
                key={i}
                type="button"
                disabled={disabled}
                onClick={() => onSelect(date)}
                className={cn(
                  "relative aspect-square rounded-full text-sm font-medium transition-all",
                  outside ? "text-ink-400/50" : "text-ink-900",
                  // A day that still has times on it reads bold; one with
                  // nothing left fades back. No outline circles: the
                  // consultant found the grey rings busy, and bold against
                  // faded already says which days are open.
                  !disabled && !outside && !isSelected && "font-semibold",
                  disabled && "cursor-not-allowed opacity-30",
                  !disabled && !isSelected && "hover:bg-maroon-50 hover:text-maroon-800",
                  isToday && !isSelected && "text-maroon-800 underline decoration-maroon-700/50 underline-offset-4",
                  isSelected && "bg-maroon-800 text-cream-50 shadow-soft",
                )}
                aria-label={date.toLocaleDateString()}
                aria-pressed={isSelected}
              >
                {date.getDate()}
              </button>
            );
          })}
        </motion.div>
      </AnimatePresence>

      {/* The grid is public — guests and customers see the same thing —
          so it says what the fading means rather than leaving it to be
          worked out from which days refuse a click. */}
      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-ink-900/5 pt-4 text-xs text-ink-400">
        <span className="inline-flex items-center gap-2">
          <span aria-hidden className="grid h-6 w-6 place-items-center rounded-full text-[0.7rem] font-semibold text-ink-900">
            8
          </span>
          Has open times
        </span>
        <span className="inline-flex items-center gap-2">
          <span aria-hidden className="grid h-6 w-6 place-items-center rounded-full text-[0.7rem] font-medium text-ink-900 opacity-30">
            8
          </span>
          Fully booked or closed
        </span>
      </div>
    </div>
  );
}

/* ─── helpers ────────────────────────────────────────────────────────────── */
function startOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}
function sameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}
