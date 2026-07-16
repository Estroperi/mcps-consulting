"use client";

import { motion, useReducedMotion, type Variants } from "framer-motion";
import * as React from "react";

type Direction = "up" | "down" | "left" | "right" | "none";

interface RevealProps {
  children: React.ReactNode;
  direction?: Direction;
  delay?: number;
  duration?: number;
  once?: boolean;
  className?: string;
  amount?: number;
}

/**
 * Scroll-triggered reveal. Respects prefers-reduced-motion.
 *
 * Tuned to be subtle: smaller offset (16px instead of 28px) and a
 * shallower viewport amount (0.12) so content reaches full opacity
 * earlier in the scroll — text never sits half-faded mid-scroll.
 */
export function Reveal({
  children,
  direction = "up",
  delay = 0,
  duration = 0.45,
  once = true,
  amount = 0.12,
  className,
}: RevealProps) {
  const reduced = useReducedMotion();

  const offset = reduced ? 0 : 12;
  const offsetMap: Record<Direction, { x: number; y: number }> = {
    up: { x: 0, y: offset },
    down: { x: 0, y: -offset },
    left: { x: offset, y: 0 },
    right: { x: -offset, y: 0 },
    none: { x: 0, y: 0 },
  };

  const variants: Variants = {
    hidden: { opacity: 0, ...offsetMap[direction] },
    visible: {
      opacity: 1,
      x: 0,
      y: 0,
      transition: { duration, delay, ease: [0.22, 1, 0.36, 1] },
    },
  };

  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once, amount }}
      variants={variants}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/** Stagger container — wrap children with `<RevealItem />` for sequenced entry. */
export function RevealStagger({
  children,
  className,
  staggerChildren = 0.06,
  delayChildren = 0,
  amount = 0.12,
}: {
  children: React.ReactNode;
  className?: string;
  staggerChildren?: number;
  delayChildren?: number;
  amount?: number;
}) {
  return (
    <motion.div
      className={className}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount }}
      variants={{
        hidden: {},
        visible: { transition: { staggerChildren, delayChildren } },
      }}
    >
      {children}
    </motion.div>
  );
}

export function RevealItem({
  children,
  className,
  direction = "up",
}: {
  children: React.ReactNode;
  className?: string;
  direction?: Direction;
}) {
  const reduced = useReducedMotion();
  const offset = reduced ? 0 : 10;
  const offsetMap: Record<Direction, { x: number; y: number }> = {
    up: { x: 0, y: offset },
    down: { x: 0, y: -offset },
    left: { x: offset, y: 0 },
    right: { x: -offset, y: 0 },
    none: { x: 0, y: 0 },
  };
  return (
    <motion.div
      className={className}
      variants={{
        hidden: { opacity: 0, ...offsetMap[direction] },
        visible: {
          opacity: 1,
          x: 0,
          y: 0,
          transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] },
        },
      }}
    >
      {children}
    </motion.div>
  );
}
