"use client";

import { motion, useScroll, useSpring } from "framer-motion";

/**
 * Maroon→gold progress bar pinned to the top of the viewport.
 * Scales smoothly with scroll position. Pure decoration.
 */
export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 24,
    mass: 0.4,
  });

  return (
    <motion.div
      style={{ scaleX, transformOrigin: "0% 50%" }}
      className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[2px] bg-gradient-to-r from-maroon-700 via-maroon-600 to-gold-500"
      aria-hidden
    />
  );
}
