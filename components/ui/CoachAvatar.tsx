"use client";

import * as React from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

interface CoachAvatarProps {
  /** Visual size preset. Falls back to a custom className override if set. */
  size?: "xs" | "sm" | "md" | "lg" | "xl" | "card";
  /** Optional ring/border around the avatar (useful on dark surfaces). */
  ring?: "none" | "gold" | "cream";
  /** Extra classes that win over the size preset. */
  className?: string;
  /** Override the alt text for an a11y-meaningful context. */
  alt?: string;
}

const sizeMap = {
  xs: "h-8 w-8",
  sm: "h-12 w-12",
  md: "h-16 w-16",
  lg: "h-24 w-24",
  xl: "h-36 w-36",
  card: "aspect-[4/5] w-full",
} as const;

const ringMap = {
  none: "",
  gold: "ring-2 ring-gold-400/60 ring-offset-2 ring-offset-cocoa-900",
  cream: "ring-2 ring-cream-50/60 ring-offset-2 ring-offset-bone-50",
} as const;

/**
 * Coach Tina's portrait, properly cropped and centered.
 * Shape:
 *   - "card" size renders a portrait-aspect tile (used on the About page
 *     founder feature).
 *   - everything else renders a perfectly round circle, centered
 *     on her face.
 *
 * Uses object-cover + object-top so wide-aspect crops still keep her
 * face visible (object-top biases away from clipping her forehead).
 */
export function CoachAvatar({
  size = "md",
  ring = "none",
  className,
  alt = "Coach Tina Sioson, founder of MCPS Consulting",
}: CoachAvatarProps) {
  const isCard = size === "card";

  return (
    <div
      className={cn(
        "relative overflow-hidden bg-cream-100",
        isCard ? "rounded-3xl" : "rounded-full",
        sizeMap[size],
        ringMap[ring],
        className,
      )}
    >
      <Image
        src="/coach-tina.jpg"
        alt={alt}
        fill
        sizes={isCard ? "(min-width: 1024px) 40vw, 90vw" : "9rem"}
        className="object-cover object-[50%_22%]"
        priority={isCard}
      />
    </div>
  );
}
