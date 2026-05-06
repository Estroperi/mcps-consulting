"use client";

import * as React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

interface AuroraProps {
  variant?: "light" | "deep" | "honey";
  className?: string;
}

/**
 * Animated multi-blob aurora background. Three colored circles drift
 * independently and blur into each other. Beige-friendly variants.
 */
export function Aurora({ variant = "light", className }: AuroraProps) {
  const reduced = useReducedMotion();

  const palette =
    variant === "deep"
      ? {
          a: "rgba(226, 181, 106, 0.45)",
          b: "rgba(168, 39, 66, 0.50)",
          c: "rgba(124, 29, 46, 0.55)",
        }
      : variant === "honey"
      ? {
          a: "rgba(198, 147, 55, 0.55)",
          b: "rgba(226, 181, 106, 0.55)",
          c: "rgba(168, 39, 66, 0.30)",
        }
      : {
          a: "rgba(198, 147, 55, 0.42)",
          b: "rgba(168, 39, 66, 0.32)",
          c: "rgba(226, 181, 106, 0.45)",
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
        animate={drift(0, 100)}
        className="absolute -left-32 top-0 h-[38rem] w-[38rem] rounded-full blur-3xl"
        style={{ background: palette.a }}
      />
      <motion.span
        animate={drift(2, 120)}
        className="absolute right-0 top-24 h-[34rem] w-[34rem] rounded-full blur-3xl"
        style={{ background: palette.b }}
      />
      <motion.span
        animate={drift(4, 80)}
        className="absolute left-1/3 bottom-0 h-[30rem] w-[30rem] rounded-full blur-3xl"
        style={{ background: palette.c }}
      />
    </div>
  );
}
