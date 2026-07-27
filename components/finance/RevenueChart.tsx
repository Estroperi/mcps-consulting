"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { peso, pesoCompact, type Bucket } from "@/lib/finance";

/**
 * Revenue-over-time bars.
 *
 * Hovering (or focusing, for keyboard users) a column pins its figures
 * into the header readout instead of floating a tooltip — the number
 * lands in the same place every time, so scrubbing across the chart
 * doesn't make the eye chase a moving label.
 */
export function RevenueChart({
  buckets,
  height = 168,
  /** Label every Nth tick on the axis. Auto-derived when omitted. */
  tickEvery,
}: {
  buckets: Bucket[];
  height?: number;
  tickEvery?: number;
}) {
  const [hovered, setHovered] = React.useState<number | null>(null);

  const max = Math.max(...buckets.map((b) => Math.abs(b.revenue)), 1);
  const total = buckets.reduce((a, b) => a + b.revenue, 0);
  const busiest = buckets.reduce(
    (best, b) => (b.revenue > (best?.revenue ?? -Infinity) ? b : best),
    buckets[0],
  );

  const active = hovered !== null ? buckets[hovered] : null;
  const step = tickEvery ?? Math.max(1, Math.ceil(buckets.length / 6));

  return (
    <div>
      {/* Readout — shows the hovered column, or the period summary at rest. */}
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[0.6rem] font-semibold uppercase tracking-[0.22em] text-ink-400">
            {active ? active.label : "Period total"}
          </p>
          <p className="font-display text-2xl text-ink-900 tabular-nums">
            {peso(active ? active.revenue : total)}
          </p>
        </div>
        <p className="text-xs text-ink-400 tabular-nums">
          {active ? (
            <>
              {active.count} transaction{active.count === 1 ? "" : "s"} submitted
            </>
          ) : busiest && busiest.revenue > 0 ? (
            <>
              Best day: {busiest.label} · {peso(busiest.revenue)}
            </>
          ) : (
            "No revenue in this window"
          )}
        </p>
      </div>

      <div
        className="flex items-end gap-[3px]"
        style={{ height }}
        onMouseLeave={() => setHovered(null)}
      >
        {buckets.map((b, i) => {
          const pct = (Math.abs(b.revenue) / max) * 100;
          const negative = b.revenue < 0;
          const isActive = hovered === i;
          return (
            <button
              key={b.key}
              type="button"
              tabIndex={0}
              aria-label={`${b.label}: ${peso(b.revenue)} from ${b.count} transactions`}
              onMouseEnter={() => setHovered(i)}
              onFocus={() => setHovered(i)}
              onBlur={() => setHovered(null)}
              className="group flex h-full flex-1 cursor-default flex-col justify-end rounded-t-sm outline-none"
            >
              <motion.span
                initial={{ height: 0 }}
                animate={{ height: `${Math.max(pct, b.revenue !== 0 ? 3 : 0)}%` }}
                transition={{ duration: 0.5, delay: i * 0.012, ease: "easeOut" }}
                className={cn(
                  "w-full rounded-t-sm transition-opacity",
                  negative
                    ? "bg-cocoa-400"
                    : "bg-gradient-to-t from-cocoa-700 via-maroon-700 to-gold-500",
                  hovered !== null && !isActive ? "opacity-40" : "opacity-100",
                  // Days with zero revenue still need a visible baseline.
                  b.revenue === 0 && "min-h-[2px] bg-bone-200",
                )}
              />
            </button>
          );
        })}
      </div>

      {/* Axis */}
      <div className="mt-2 flex gap-[3px] border-t border-cocoa-700/10 pt-2">
        {buckets.map((b, i) => (
          <span
            key={b.key}
            className={cn(
              "flex-1 text-center text-[0.55rem] uppercase tracking-[0.1em] text-ink-400",
              i % step === 0 || i === buckets.length - 1 ? "" : "invisible",
            )}
          >
            {b.label}
          </span>
        ))}
      </div>

      <p className="mt-3 text-[0.62rem] uppercase tracking-[0.18em] text-ink-400">
        Peak {pesoCompact(max)} · verified less refunds
      </p>
    </div>
  );
}
