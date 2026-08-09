"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface TimeSlotsProps {
  date: Date | null;
  /** Slots the user has chosen, in pick order. Up to 3. */
  selected: string[];
  onToggle: (slot: string) => void;
  /** "HH:MM" slots already taken on the selected date. */
  taken?: string[];
  /** "HH:MM" slots the team has taken off the calendar. */
  blocked?: string[];
  /** True when the whole date is closed. */
  fullDay?: boolean;
  loading?: boolean;
  /** Maximum number of choices the user can pick. */
  max?: number;
}

/** 8:00 AM – 5:00 PM PHT, every 30 min, with a noon-1pm lunch break skipped.
 *  Last bookable slot is 4:30 PM so the session wraps by 5:00 PM. */
const DEFAULT_SLOTS = [
  "08:00", "08:30", "09:00", "09:30", "10:00", "10:30",
  "11:00", "11:30",
  "13:00", "13:30", "14:00", "14:30", "15:00", "15:30",
  "16:00", "16:30",
];

export function TimeSlots({
  date,
  selected,
  onToggle,
  taken = [],
  blocked = [],
  fullDay = false,
  loading = false,
  max = 3,
}: TimeSlotsProps) {
  if (!date) {
    return (
      <div className="rounded-3xl border border-dashed border-ink-900/15 p-8 text-center">
        <p className="text-ink-400">Pick a date to see available times.</p>
      </div>
    );
  }

  const dayLabel = date.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  const atCap = selected.length >= max;

  return (
    <div className="rounded-3xl border border-ink-900/8 bg-blush-50 p-5 shadow-warm-glow sm:p-7">
      <div className="flex items-baseline justify-between">
        <h3 className="font-display text-xl text-ink-900">{dayLabel}</h3>
        <span className="text-xs uppercase tracking-[0.22em] text-ink-400">
          {loading ? "Checking…" : "PHT (UTC+8)"}
        </span>
      </div>

      {fullDay ? (
        <p className="mt-4 rounded-2xl bg-ink-900/5 px-4 py-3 text-sm text-ink-400">
          Coach Tina isn&rsquo;t available on this date. Please pick another
          day.
        </p>
      ) : (
        <p className="mt-2 text-sm text-ink-400">
          Pick up to{" "}
          <span className="font-semibold text-maroon-800">
            {max} time choices
          </span>
          . We&rsquo;ll confirm one that works for both sides.
        </p>
      )}

      <motion.div layout className="mt-5 grid grid-cols-3 gap-2 sm:grid-cols-4">
        {DEFAULT_SLOTS.map((s) => {
          const isTaken = taken.includes(s);
          // Unavailable and booked look the same to a customer, but they
          // aren't the same thing — "booked" leaks that someone else has
          // the slot, "unavailable" doesn't. Blocked wins the label.
          const isBlocked = fullDay || blocked.includes(s);
          const pickIndex = selected.indexOf(s);
          const isSelected = pickIndex !== -1;
          const off = isTaken || isBlocked;
          const disabled = off || loading || (!isSelected && atCap);
          return (
            <motion.button
              key={s}
              layout
              type="button"
              disabled={disabled}
              onClick={() => onToggle(s)}
              whileTap={{ scale: disabled ? 1 : 0.97 }}
              title={
                isBlocked ? "Unavailable" : isTaken ? "Already booked" : undefined
              }
              className={cn(
                "relative rounded-xl border px-3 py-3 text-sm font-medium transition-all",
                off
                  ? "cursor-not-allowed border-ink-900/10 bg-ink-900/5 text-ink-400/60 line-through"
                  : isSelected
                  ? "border-maroon-800 bg-maroon-800 text-cream-50 shadow-soft"
                  : disabled
                  ? "cursor-not-allowed border-ink-900/10 text-ink-400/60"
                  : "border-ink-900/10 text-ink-900 hover:border-maroon-700 hover:text-maroon-800",
              )}
            >
              {to12h(s)}
              {isSelected ? (
                <span
                  aria-hidden
                  className="absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-gold-500 text-[0.65rem] font-bold text-cocoa-900 ring-2 ring-blush-50"
                >
                  {pickIndex + 1}
                </span>
              ) : null}
            </motion.button>
          );
        })}
      </motion.div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-400">
        <span>
          {fullDay
            ? "This date is closed."
            : [
                taken.length > 0
                  ? `${taken.length} booked`
                  : "",
                blocked.length > 0 ? `${blocked.length} unavailable` : "",
              ]
                .filter(Boolean)
                .join(" · ") || "All slots open."}
        </span>
        <span>
          {selected.length} of {max} picked.
        </span>
      </div>
    </div>
  );
}

function to12h(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  const period = h >= 12 ? "PM" : "AM";
  const hr = ((h + 11) % 12) + 1;
  return `${hr}:${m.toString().padStart(2, "0")} ${period}`;
}
