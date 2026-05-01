"use client";

import * as React from "react";
import { motion, useMotionValue, useSpring, useReducedMotion } from "framer-motion";

/**
 * Subtle gradient halo that follows the cursor on `pointer:fine` devices.
 * Auto-disables for touch input and prefers-reduced-motion users.
 */
export function CursorHalo() {
  const reduced = useReducedMotion();
  const x = useMotionValue(-9999);
  const y = useMotionValue(-9999);
  const sx = useSpring(x, { stiffness: 90, damping: 18, mass: 0.4 });
  const sy = useSpring(y, { stiffness: 90, damping: 18, mass: 0.4 });
  const [enabled, setEnabled] = React.useState(false);

  React.useEffect(() => {
    if (reduced) return;
    const mq = window.matchMedia("(pointer: fine)");
    if (!mq.matches) return;
    setEnabled(true);

    function onMove(e: PointerEvent) {
      x.set(e.clientX);
      y.set(e.clientY);
    }
    window.addEventListener("pointermove", onMove);
    return () => window.removeEventListener("pointermove", onMove);
  }, [reduced, x, y]);

  if (!enabled) return null;

  return (
    <motion.div
      aria-hidden
      style={{
        x: sx,
        y: sy,
        translateX: "-50%",
        translateY: "-50%",
      }}
      className="pointer-events-none fixed left-0 top-0 z-[40] h-[420px] w-[420px] rounded-full opacity-50 mix-blend-multiply"
    >
      <div
        className="h-full w-full rounded-full blur-3xl"
        style={{
          background:
            "radial-gradient(closest-side, rgba(192,138,48,0.25), rgba(124,29,46,0.10), transparent)",
        }}
      />
    </motion.div>
  );
}
