"use client";

import * as React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

interface AuroraProps {
  /** Visual variant — light is for cream sections, deep for dark sections. */
  variant?: "light" | "deep";
  /** Decorative; sits behind content with pointer-events:none. */
  className?: string;
}

/**
 * Animated multi-blob aurora-style background. Three colored circles drift
 * independently and blur into each other, creating a slow, ambient glow.
 *
 * Drop one inside any `relative isolate` section to make it feel alive.
 */
export function Aurora({ variant = "light", className }: AuroraProps) {
  const reduced = useReducedMotion();

  const palette =
    variant === "deep"
      ? {
          a: "rgba(218, 167, 105, 0.45)",
          b: "rgba(168, 39, 66, 0.45)",
          c: "rgba(124, 29, 46, 0.55)",
        }
      : {
          a: "rgba(192, 138, 48, 0.32)",
          b: "rgba(168, 39, 66, 0.30)",
          c: "rgba(218, 167, 105, 0.34)",
        };

  const drift = (delay: number, range = 80) =>
    reduced
      ? {}
      : {
          x: [0, range, -range / 2, 0],
          y: [0, -range / 2, range, 0],
          transition: {
            duration: 22 + delay * 4,
            repeat: Infinity,
            ease: "easeInOut",
            delay,
          },
        };

  return (
    <div
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-0 -z-10 overflow-hidden",
        className,
      )}
    >
      <motion.span
        animate={drift(0, 90)}
        className="absolute -left-32 top-0 h-[34rem] w-[34rem] rounded-full blur-3xl"
        style={{ background: palette.a }}
      />
      <motion.span
        animate={drift(2, 110)}
        className="absolute right-0 top-24 h-[30rem] w-[30rem] rounded-full blur-3xl"
        style={{ background: palette.b }}
      />
      <motion.span
        animate={drift(4, 70)}
        className="absolute left-1/3 bottom-0 h-[26rem] w-[26rem] rounded-full blur-3xl"
        style={{ background: palette.c }}
      />
    </div>
  );
}
