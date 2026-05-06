"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";

/**
 * Top-of-page navigation progress bar.
 *
 * In Next.js dev mode each route gets compiled on its first visit, which
 * can take several seconds. Without feedback, users think the page is
 * frozen. This bar shows up the moment the URL changes and animates a
 * fake-but-honest progress that hangs near 90% until the new page is
 * actually mounted (when `pathname` updates).
 *
 * Sits above ScrollProgress (z-[70]) and is `pointer-events: none` so
 * it never eats clicks.
 */
export function NavProgress() {
  const pathname = usePathname();
  const [active, setActive] = React.useState(false);
  const [progress, setProgress] = React.useState(0);
  const lastPath = React.useRef(pathname);

  // Hook into every <Link> click on the page.
  React.useEffect(() => {
    function onClick(e: MouseEvent) {
      const t = e.target as HTMLElement | null;
      if (!t) return;
      const a = t.closest("a");
      if (!a) return;

      // Modifier keys / new-tab clicks → browser handles, skip.
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (a.target === "_blank") return;

      const href = a.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) {
        return;
      }
      // External links → let the browser handle.
      try {
        const url = new URL(href, window.location.href);
        if (url.origin !== window.location.origin) return;
        if (url.pathname === window.location.pathname) return;
      } catch {
        return;
      }

      setActive(true);
      setProgress(8);
    }

    window.addEventListener("click", onClick, { capture: true });
    return () => window.removeEventListener("click", onClick, { capture: true } as EventListenerOptions);
  }, []);

  // While active, creep progress toward 90% so the user feels motion.
  React.useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => {
      setProgress((p) => {
        if (p >= 90) return p;
        const step = p < 30 ? 6 : p < 60 ? 3 : 1;
        return Math.min(90, p + step);
      });
    }, 220);
    return () => window.clearInterval(id);
  }, [active]);

  // When the pathname actually changes, snap to 100% and fade out.
  React.useEffect(() => {
    if (pathname !== lastPath.current) {
      lastPath.current = pathname;
      setProgress(100);
      const id = window.setTimeout(() => {
        setActive(false);
        setProgress(0);
      }, 320);
      return () => window.clearTimeout(id);
    }
  }, [pathname]);

  return (
    <AnimatePresence>
      {active ? (
        <motion.div
          key="nav-progress"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="pointer-events-none fixed inset-x-0 top-0 z-[70] h-[3px] overflow-hidden"
          aria-hidden
        >
          <motion.div
            animate={{ width: `${progress}%` }}
            transition={{ ease: "easeOut", duration: 0.25 }}
            className="h-full bg-gradient-to-r from-maroon-700 via-maroon-500 to-gold-400 shadow-[0_0_12px_rgba(192,138,48,0.55)]"
          />
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
