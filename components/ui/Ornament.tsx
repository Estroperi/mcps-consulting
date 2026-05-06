"use client";

import * as React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

/**
 * Decorative slow-spinning ring with a small orbiting dot.
 * Drop one into the background of a section for some quiet kinetic interest.
 *
 * Pure decoration — pointer-events:none and aria-hidden.
 */
export function Ornament({
  className,
  size = 320,
  strokeOpacity = 0.18,
}: {
  className?: string;
  size?: number;
  strokeOpacity?: number;
}) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      aria-hidden
      className={cn("pointer-events-none absolute", className)}
      style={{ width: size, height: size }}
      animate={reduced ? {} : { rotate: 360 }}
      transition={{ duration: 50, repeat: Infinity, ease: "linear" }}
    >
      <svg
        viewBox="0 0 100 100"
        className="h-full w-full"
        fill="none"
      >
        <circle
          cx="50"
          cy="50"
          r="48"
          stroke="#8b1e3f"
          strokeOpacity={strokeOpacity}
          strokeWidth="0.5"
          strokeDasharray="2 4"
        />
        <circle
          cx="50"
          cy="50"
          r="36"
          stroke="#c69337"
          strokeOpacity={strokeOpacity * 1.3}
          strokeWidth="0.3"
        />
        <circle
          cx="50"
          cy="2"
          r="2"
          fill="#c69337"
          opacity="0.8"
        />
        <circle
          cx="14"
          cy="50"
          r="1.2"
          fill="#8b1e3f"
          opacity="0.6"
        />
      </svg>
    </motion.div>
  );
}

/** Decorative wavy divider line between sections. */
export function WaveDivider({ className }: { className?: string }) {
  return (
    <div className={cn("relative h-12 w-full overflow-hidden", className)} aria-hidden>
      <svg
        viewBox="0 0 1440 80"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full"
      >
        <defs>
          <linearGradient id="wave-grad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#7c1d2e" stopOpacity="0" />
            <stop offset="0.3" stopColor="#7c1d2e" stopOpacity="0.55" />
            <stop offset="0.7" stopColor="#c69337" stopOpacity="0.55" />
            <stop offset="1" stopColor="#c69337" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M0,40 C160,80 320,0 480,40 C640,80 800,0 960,40 C1120,80 1280,0 1440,40"
          fill="none"
          stroke="url(#wave-grad)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
