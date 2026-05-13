"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface TimeSlotsProps {
  date: Date | null;
  selected: string | null;
  onSelect: (slot: string) => void;
  /** "HH:MM" slots already taken on the selected date. */
  taken?: string[];
  loading?: boolean;
}

/** 8:00 AM – 6:00 PM PHT, every 30 min, with a noon-1pm lunch break skipped. */
const DEFAULT_SLOTS = [
  "08:00", "08:30", "09:00", "09:30", "10:00", "10:30",
  "11:00", "11:30",
  "13:00", "13:30", "14:00", "14:30", "15:00", "15:30",
  "16:00", "16:30", "17:00", "17:30",
];

export function TimeSlots({
  date,
  selected,
  onSelect,
  taken = [],
  loading = false,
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

  return (
    <div className="rounded-3xl border border-ink-900/8 bg-blush-50 p-5 shadow-warm-glow sm:p-7">
      <div className="flex items-baseline justify-between">
        <h3 className="font-display text-xl text-ink-900">{dayLabel}</h3>
        <span className="text-xs uppercase tracking-[0.22em] text-ink-400">
          {loading ? "Checking…" : "PHT (UTC+8)"}
        </span>
      </div>

      <motion.div layout className="mt-5 grid grid-cols-3 gap-2 sm:grid-cols-4">
        {DEFAULT_SLOTS.map((s) => {
          const isTaken = taken.includes(s);
          const isSelected = selected === s;
          const disabled = isTaken || loading;
          return (
            <motion.button
              key={s}
              layout
              type="button"
              disabled={disabled}
              onClick={() => onSelect(s)}
              whileTap={{ scale: disabled ? 1 : 0.97 }}
              className={cn(
                "rounded-xl border px-3 py-3 text-sm font-medium transition-all",
                isTaken
                  ? "cursor-not-allowed border-ink-900/10 bg-ink-900/5 text-ink-400/60 line-through"
                  : isSelected
                  ? "border-maroon-800 bg-maroon-800 text-cream-50 shadow-soft"
                  : loading
                  ? "border-ink-900/10 text-ink-400/60"
                  : "border-ink-900/10 text-ink-900 hover:border-maroon-700 hover:text-maroon-800",
              )}
            >
              {to12h(s)}
            </motion.button>
          );
        })}
      </motion.div>

      {taken.length > 0 ? (
        <p className="mt-4 text-xs text-ink-400">
          {taken.length} slot{taken.length === 1 ? "" : "s"} already booked.
        </p>
      ) : null}
    </div>
  );
}

function to12h(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  const period = h >= 12 ? "PM" : "AM";
  const hr = ((h + 11) % 12) + 1;
  return `${hr}:${m.toString().padStart(2, "0")} ${period}`;
}
