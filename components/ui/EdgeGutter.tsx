"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Decorative side-gutter tagline that fills the empty space on wide
 * viewports (xl+). Pure presentation; hidden on smaller screens so
 * mobile/tablet stays clean. Sits absolutely inside its parent — the
 * parent must be `relative isolate overflow-hidden`.
 *
 * Used to make the home page feel intentionally framed instead of
 * floating in white space when the user zooms out.
 */
interface EdgeGutterProps {
  /** Which gutter to occupy. */
  side: "left" | "right";
  /** Top-aligned distance from the top of the section. */
  top?: string;
  /** Tone of the text. */
  tone?: "warm" | "muted";
  /** The text to render — rotated 90° so it reads vertically. */
  label?: string;
  className?: string;
}

export function EdgeGutter({
  side,
  top = "20%",
  tone = "warm",
  label = "MCPS · MADE FOR COURAGEOUS & PURPOSEFUL SOLUTIONS",
  className,
}: EdgeGutterProps) {
  const toneClass =
    tone === "warm"
      ? "text-maroon-800/40"
      : "text-cocoa-700/30";
  const sideClass = side === "left" ? "left-6 xl:left-8" : "right-6 xl:right-8";
  // CSS writing-mode handles the vertical orientation cleanly without
  // dealing with transform-origin math.
  const writingMode =
    side === "left"
      ? { writingMode: "vertical-rl" as const, transform: "rotate(180deg)" }
      : { writingMode: "vertical-rl" as const };

  return (
    <div
      aria-hidden
      className={cn(
        "pointer-events-none absolute hidden xl:block",
        sideClass,
        className,
      )}
      style={{ top }}
    >
      <span
        className={cn(
          "inline-flex items-center gap-3 whitespace-nowrap font-mono text-[0.7rem] font-semibold uppercase tracking-[0.08em]",
          toneClass,
        )}
        style={writingMode}
      >
        <span className="glyph-diamond" />
        {label}
        <span className="glyph-diamond" />
      </span>
    </div>
  );
}
