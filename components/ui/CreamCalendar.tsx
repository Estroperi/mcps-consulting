"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import {
  IconCalendar,
  IconChevronLeft,
  IconChevronRight,
  IconClose,
} from "@/components/icons/Icon";
import { cellYmd, formatManila, manilaInstant, manilaYmd } from "@/lib/time/manila";

/** The coach's working hours, as the engagement calendar offers them. */
export const SESSION_HOURS = [8, 9, 10, 11, 13, 14, 15, 16];

export function hourLabel(h: number) {
  return h > 12 ? `${h - 12}:00 PM` : h === 12 ? "12:00 PM" : `${h}:00 AM`;
}

const W = 296;

/**
 * The one pop-up calendar of the admin side.
 *
 * It started as the Session Tracker's "Set a schedule first" (10 October
 * 2026); the client then asked (11 October) for every date the admin
 * picks to look and work the same — cream, not the browser's white date
 * box: rescheduling a session that didn't push through, and the dates on
 * the New Project form. A month first; with `withTime`, the session hours
 * of the picked day under it, then the confirm button. Without, a day is
 * picked by clicking it.
 *
 * Drawn into the page body against the button that opened it: the
 * console's cards are animated (transformed), and a fixed panel inside one
 * would be placed relative to the card instead of the window.
 */
export function CalendarPopover({
  anchor,
  onClose,
  eyebrow,
  label,
  value,
  withTime = false,
  minDay,
  maxDay,
  taken,
  confirmLabel = "Set schedule",
  busy = false,
  error,
  onConfirm,
  onClear,
}: {
  /** Where the clicked button is on screen. */
  anchor: DOMRect | null;
  onClose: () => void;
  /** The small maroon line above the month — what is being dated. */
  eyebrow?: string;
  /** For screen readers. */
  label: string;
  /** "YYYY-MM-DD" and the hour, when something is set already. */
  value: { day: string | null; hour: number | null };
  withTime?: boolean;
  /** Days before this one can't be picked ("YYYY-MM-DD"). */
  minDay?: string;
  /** Days after this one can't be picked. */
  maxDay?: string;
  /** Hours already used, by day — the day gets a dot, the hours are struck out. */
  taken?: Map<string, number[]>;
  confirmLabel?: string;
  busy?: boolean;
  error?: string | null;
  onConfirm: (day: string, hour: number | null) => void;
  onClear?: () => void;
}) {
  const todayKey = manilaYmd();
  const [day, setDay] = React.useState<string | null>(value.day);
  const [hour, setHour] = React.useState<number | null>(value.hour);
  // Opens on the set day's month, else this month (or the last allowed).
  const [cursor, setCursor] = React.useState(() => {
    const start = value.day ?? (maxDay && maxDay < todayKey ? maxDay : todayKey);
    const [y, m] = start.split("-").map(Number);
    return new Date(y, m - 1, 1);
  });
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

  const grid = React.useMemo(() => buildMonthGrid(cursor), [cursor]);
  const monthLabel = cursor.toLocaleString("en-US", { month: "long", year: "numeric" });
  const takenToday = new Set(day ? taken?.get(day) ?? [] : []);
  const timeOk =
    !withTime ||
    (day !== null &&
      hour !== null &&
      !takenToday.has(hour) &&
      (manilaInstant(day, `${hour}:00`)?.getTime() ?? 0) > Date.now());

  function move(months: number) {
    const next = new Date(cursor);
    next.setMonth(next.getMonth() + months);
    setCursor(next);
  }

  const outOfRange = (k: string) => Boolean((minDay && k < minDay) || (maxDay && k > maxDay));

  if (!mounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-[60]" onMouseDown={onClose}>
      <motion.div
        ref={panel}
        role="dialog"
        aria-label={label}
        onMouseDown={(e) => e.stopPropagation()}
        initial={{ opacity: 0, y: -4, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.14 }}
        style={{ width: W, top: pos?.top ?? -9999, left: pos?.left ?? -9999 }}
        className="absolute rounded-2xl border border-cocoa-700/15 bg-cream-50 p-3 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <div className="min-w-0">
            {eyebrow ? (
              <p className="truncate text-[0.6rem] font-semibold uppercase tracking-[0.18em] text-maroon-800">
                {eyebrow}
              </p>
            ) : null}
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
            const off = outOfRange(k);
            const on = k === day;
            return (
              <button
                key={i}
                type="button"
                disabled={off}
                onClick={() => {
                  setDay(k);
                  // A date on its own is picked by the click.
                  if (!withTime) onConfirm(k, null);
                }}
                aria-pressed={on}
                className={cn(
                  "relative mx-auto grid h-8 w-8 place-items-center rounded-lg text-xs transition",
                  on
                    ? "bg-maroon-800 font-semibold text-cream-50"
                    : off
                      ? "cursor-not-allowed text-ink-400/35"
                      : inMonth
                        ? "font-medium text-ink-900 hover:bg-maroon-50"
                        : "text-ink-400/70 hover:bg-maroon-50",
                  k === todayKey && !on && "ring-1 ring-inset ring-maroon-700/60",
                )}
              >
                {cell.date.getDate()}
                {taken?.has(k) ? (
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

        {withTime && day ? (
          <div className="mt-2 border-t border-cocoa-700/10 pt-2">
            <p className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-ink-400">
              {formatManila(manilaInstant(day) ?? day, { weekday: "short", month: "short", day: "numeric" })} · time
            </p>
            <div className="mt-1.5 grid grid-cols-4 gap-1">
              {SESSION_HOURS.map((h) => {
                const gone = (manilaInstant(day, `${h}:00`)?.getTime() ?? 0) <= Date.now();
                const clash = takenToday.has(h);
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
              onClear?.();
            }}
            className="text-xs font-medium text-maroon-800 hover:underline"
          >
            Clear
          </button>
          {withTime ? (
            <button
              type="button"
              onClick={() => day && timeOk && onConfirm(day, hour)}
              disabled={busy || !day || !timeOk}
              className="rounded-full bg-maroon-800 px-4 py-1.5 text-xs font-semibold text-cream-50 transition hover:bg-maroon-700 disabled:opacity-40"
            >
              {busy ? "Saving…" : confirmLabel}
            </button>
          ) : !outOfRange(todayKey) ? (
            <button
              type="button"
              onClick={() => onConfirm(todayKey, null)}
              className="text-xs font-medium text-maroon-800 hover:underline"
            >
              Today
            </button>
          ) : null}
        </div>
      </motion.div>
    </div>,
    document.body,
  );
}

/**
 * A date field that opens the cream calendar — in place of the browser's
 * own date box on the admin's forms (client, 11 October 2026).
 */
export function DateField({
  id,
  value,
  onChange,
  minDay,
  maxDay,
  eyebrow,
  placeholder = "Pick a date",
  className,
}: {
  id?: string;
  /** "YYYY-MM-DD", or "" when nothing is picked. */
  value: string;
  onChange: (v: string) => void;
  minDay?: string;
  maxDay?: string;
  eyebrow?: string;
  placeholder?: string;
  className?: string;
}) {
  const [anchor, setAnchor] = React.useState<DOMRect | null>(null);
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <button
        id={id}
        type="button"
        onClick={(e) => {
          setAnchor(e.currentTarget.getBoundingClientRect());
          setOpen(true);
        }}
        aria-haspopup="dialog"
        className={cn(
          "inline-flex items-center justify-between gap-3 rounded-2xl border border-ink-900/10 bg-cream-50 px-4 py-3 text-left text-sm outline-none transition hover:border-maroon-700/40 focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10",
          value ? "text-ink-900" : "text-ink-400",
          className,
        )}
      >
        <span>{value ? longDay(value) : placeholder}</span>
        <IconCalendar className="h-4 w-4 shrink-0 text-maroon-800" />
      </button>
      {open ? (
        <CalendarPopover
          anchor={anchor}
          onClose={() => setOpen(false)}
          eyebrow={eyebrow}
          label={eyebrow ?? "Pick a date"}
          value={{ day: value || null, hour: null }}
          minDay={minDay}
          maxDay={maxDay}
          onConfirm={(day) => {
            onChange(day);
            setOpen(false);
          }}
          onClear={() => {
            onChange("");
            setOpen(false);
          }}
        />
      ) : null}
    </>
  );
}

/** "October 22, 2026" for a "YYYY-MM-DD". */
export function longDay(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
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
