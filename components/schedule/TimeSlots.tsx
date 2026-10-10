"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { BOOKABLE_SLOTS } from "@/lib/schedule/slots";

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
  /** "HH:MM" slots that have already gone today, by Manila's clock. */
  past?: string[];
  loading?: boolean;
  /** Maximum number of choices the user can pick. */
  max?: number;
  /** The fewest choices a request needs. */
  min?: number;
  /** Smaller type and spacing, for the column beside the calendar. */
  compact?: boolean;
}

const DEFAULT_SLOTS = BOOKABLE_SLOTS;

export function TimeSlots({
  date,
  selected,
  onToggle,
  taken = [],
  blocked = [],
  fullDay = false,
  past = [],
  loading = false,
  max = 3,
  min = 1,
  compact = false,
}: TimeSlotsProps) {
  if (!date) {
    return (
      <div className={cn("rounded-3xl border border-dashed border-ink-900/15 text-center", compact ? "p-5" : "p-8")}>
        <p className={cn("text-ink-400", compact && "text-sm")}>Pick a date to see available times.</p>
      </div>
    );
  }

  const dayLabel = date.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  const atCap = selected.length >= max;
  /* A customer doesn't need to know whether a faded time is someone's
     booking or a block the team put in — both are simply gone. */
  const openCount = fullDay
    ? 0
    : DEFAULT_SLOTS.filter(
        (s) => !taken.includes(s) && !blocked.includes(s) && !past.includes(s),
      ).length;

  return (
    <div className={cn("rounded-3xl border border-ink-900/8 bg-blush-50 shadow-warm-glow", compact ? "p-4 sm:p-5" : "p-5 sm:p-7")}>
      <div className="flex items-baseline justify-between">
        <h3 className={cn("font-display text-ink-900", compact ? "text-lg" : "text-xl")}>{dayLabel}</h3>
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
        <p className={cn("mt-2 text-ink-400", compact ? "text-xs" : "text-sm")}>
          Pick{" "}
          <span className="font-semibold text-maroon-800">
            {min >= max ? `${max} times` : min > 1 ? `${min} or ${max} times` : `up to ${max} time choices`}
          </span>
          . Each one is a{" "}
          <span className="font-semibold text-maroon-800">
            30-minute online meeting
          </span>
          ; we&rsquo;ll confirm the one that works for both sides.
        </p>
      )}

      <motion.div layout className={cn("grid grid-cols-3 sm:grid-cols-4", compact ? "mt-3 gap-1.5" : "mt-5 gap-2")}>
        {DEFAULT_SLOTS.map((s) => {
          const isTaken = taken.includes(s);
          // Unavailable and booked look the same to a customer, but they
          // aren't the same thing — "booked" leaks that someone else has
          // the slot, "unavailable" doesn't. Blocked wins the label.
          const isBlocked = fullDay || blocked.includes(s);
          // Earlier today — a time that has gone can't be asked for.
          const isPast = past.includes(s);
          const pickIndex = selected.indexOf(s);
          const isSelected = pickIndex !== -1;
          const off = isTaken || isBlocked || isPast;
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
                isBlocked
                  ? "Unavailable"
                  : isPast
                    ? "This time has already passed"
                    : isTaken
                      ? "Already booked"
                      : undefined
              }
              // Open times are bold and full-strength; taken or blocked
              // ones fade to grey. The calendar is public, so this is
              // what everyone sees — signed in or not — and it has to
              // read at a glance which times are still there to ask for.
              className={cn(
                "relative rounded-xl border transition-all",
                compact ? "px-2 py-2 text-xs" : "px-3 py-3 text-sm",
                off
                  ? "cursor-not-allowed border-ink-900/5 bg-ink-900/[0.04] font-normal text-ink-400/45"
                  : isSelected
                  ? "border-maroon-800 bg-maroon-800 font-semibold text-cream-50 shadow-soft"
                  : disabled
                  ? "cursor-not-allowed border-ink-900/10 font-semibold text-ink-400/60"
                  : "border-ink-900/15 bg-white/60 font-semibold text-ink-900 hover:border-maroon-700 hover:text-maroon-800",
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

      <div className={cn("flex flex-wrap items-center justify-between gap-2 text-xs text-ink-400", compact ? "mt-3" : "mt-4")}>
        <span className="inline-flex items-center gap-3">
          {fullDay ? (
            "This date is closed."
          ) : (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden className="h-2.5 w-2.5 rounded-sm border border-ink-900/25 bg-white" />
                <b className="font-semibold text-ink-900">{openCount}</b> open
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden className="h-2.5 w-2.5 rounded-sm bg-ink-900/10" />
                {DEFAULT_SLOTS.length - openCount} taken
              </span>
            </>
          )}
        </span>
        <span>
          {selected.length} of {max} picked
          {min > 1 && selected.length < min ? (min >= max ? ` — pick ${min - selected.length} more` : ` — at least ${min}`) : ""}.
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
