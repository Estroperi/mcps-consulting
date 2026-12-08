"use client";

import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { IconChevronLeft, IconChevronRight } from "@/components/icons/Icon";

export type CalendarItem = {
  /** "YYYY-MM-DD" in Manila time. */
  day: string;
  /** "10:30 AM", already in Manila time. */
  time: string;
  /** Sort key within the day. */
  at: string;
  kind: "project" | "consultation" | "webinar";
  title: string;
  sub: string;
  href: string;
};

const KIND: Record<CalendarItem["kind"], { label: string; dot: string; chip: string }> = {
  project: { label: "Project session", dot: "bg-maroon-800", chip: "bg-maroon-800/10 text-maroon-800" },
  consultation: { label: "Consultation", dot: "bg-gold-500", chip: "bg-gold-500/15 text-cocoa-900" },
  webinar: { label: "Webinar", dot: "bg-ember-600", chip: "bg-ember-600/10 text-ember-700" },
};

const WEEK = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/**
 * Everything on the schedule in one month view (Sya, 8 December 2026):
 * project sessions, approved consultations and webinars together. Clicking
 * a day lists what is on it.
 */
export function OverviewCalendar({ items, today }: { items: CalendarItem[]; today: string }) {
  const [cursor, setCursor] = React.useState(() => {
    const [y, m] = today.split("-").map(Number);
    return new Date(y, m - 1, 1);
  });
  const [picked, setPicked] = React.useState(today);

  const byDay = React.useMemo(() => {
    const map = new Map<string, CalendarItem[]>();
    for (const it of items) map.set(it.day, [...(map.get(it.day) ?? []), it]);
    for (const list of map.values()) list.sort((a, b) => a.at.localeCompare(b.at));
    return map;
  }, [items]);

  const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  const start = new Date(first);
  start.setDate(1 - first.getDay());
  const cells = Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d;
  });
  // Drop a last row that belongs wholly to the next month.
  const shown = cells.slice(35).every((d) => d.getMonth() !== cursor.getMonth()) ? cells.slice(0, 35) : cells;
  const dayItems = byDay.get(picked) ?? [];
  const pickedLabel = new Date(`${picked}T00:00:00`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <div>
        <div className="mb-3 flex items-center justify-between">
          <p className="font-display text-lg text-ink-900">
            {cursor.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
          </p>
          <div className="flex gap-1">
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}
              className="grid h-8 w-8 place-items-center rounded-full border border-cocoa-700/15 bg-cream-50 text-maroon-800 transition hover:border-maroon-700/40"
            >
              <IconChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Next month"
              onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}
              className="grid h-8 w-8 place-items-center rounded-full border border-cocoa-700/15 bg-cream-50 text-maroon-800 transition hover:border-maroon-700/40"
            >
              <IconChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-ink-400">
          {WEEK.map((w) => (
            <span key={w} className="py-1">
              {w}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {shown.map((d) => {
            const key = ymd(d);
            const list = byDay.get(key) ?? [];
            const inMonth = d.getMonth() === cursor.getMonth();
            const past = key < today;
            const kinds = [...new Set(list.map((it) => it.kind))];
            return (
              <button
                key={key}
                type="button"
                onClick={() => setPicked(key)}
                aria-pressed={picked === key}
                aria-label={`${key}${list.length ? `, ${list.length} scheduled` : ""}`}
                className={cn(
                  "flex h-14 flex-col items-center justify-center gap-1 rounded-xl text-sm transition",
                  picked === key
                    ? "bg-maroon-800 text-cream-50"
                    : "bg-cream-50 hover:bg-blush-50",
                  !inMonth || past ? (picked === key ? "" : "text-ink-400/60") : picked === key ? "" : "text-ink-900",
                  key === today && picked !== key && "ring-1 ring-maroon-700/40",
                )}
              >
                <span>{d.getDate()}</span>
                <span className="flex h-1.5 gap-0.5">
                  {kinds.map((k) => (
                    <span
                      key={k}
                      className={cn("h-1.5 w-1.5 rounded-full", picked === key ? "bg-cream-50" : KIND[k].dot)}
                    />
                  ))}
                </span>
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-400">
          {(Object.keys(KIND) as CalendarItem["kind"][]).map((k) => (
            <span key={k} className="inline-flex items-center gap-1.5">
              <span className={cn("h-2 w-2 rounded-full", KIND[k].dot)} />
              {KIND[k].label}
            </span>
          ))}
        </div>
      </div>

      <div className="rounded-2xl bg-bone-50/70 p-4">
        <p className="text-xs font-semibold uppercase tracking-[0.1em] text-maroon-800">{pickedLabel}</p>
        {dayItems.length === 0 ? (
          <p className="mt-6 text-center text-sm text-ink-400">Nothing scheduled.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {dayItems.map((it, i) => (
              <li key={`${it.href}-${i}`}>
                <Link
                  href={it.href}
                  className="group block rounded-xl border border-cocoa-700/10 bg-white/70 p-3 transition hover:border-maroon-700/30"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-ink-900">{it.time}</span>
                    <span className={cn("rounded-full px-2 py-0.5 text-[0.65rem] font-semibold uppercase tracking-[0.06em]", KIND[it.kind].chip)}>
                      {KIND[it.kind].label}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-1 text-sm text-ink-900 group-hover:text-maroon-800">{it.title}</p>
                  <p className="line-clamp-1 text-xs text-ink-400">{it.sub}</p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
