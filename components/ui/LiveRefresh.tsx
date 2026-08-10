"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

/**
 * Keeps a server-rendered page current without anyone pressing reload.
 *
 * The consoles are multi-user: the accountant records a payment, the
 * admin approves a booking, and everyone else's screen goes on showing
 * what was true when they opened it. `router.refresh()` re-fetches the
 * server components and merges the result, so React state — an open
 * form, a half-typed amount, an expanded row — survives the update.
 * That's what makes this safe to run on a timer.
 *
 * Three triggers, cheapest first:
 *
 *   · coming back to the tab, which is when a stale screen is most
 *     likely and most noticed
 *   · regaining focus, for a second window on the same machine
 *   · a poll, for a screen left open and watched
 *
 * Hidden tabs don't poll. A laptop with eight console tabs open
 * shouldn't be eight times the load for eight views nobody is reading.
 */
export function LiveRefresh({
  intervalMs = 12_000,
}: {
  /** How often a visible, idle page re-checks. */
  intervalMs?: number;
}) {
  const router = useRouter();

  React.useEffect(() => {
    // Refreshing under someone's cursor is the one case where this
    // could feel like interference, so it waits until they're done.
    // The immediate triggers below are exempt: coming back to a tab
    // means you weren't typing.
    const isTyping = () => {
      const el = document.activeElement;
      if (!el) return false;
      const tag = el.tagName;
      return (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        (el as HTMLElement).isContentEditable
      );
    };

    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      router.refresh();
    };

    const onVisible = () => {
      if (document.visibilityState === "visible") router.refresh();
    };

    const timer = window.setInterval(() => {
      if (isTyping()) return;
      refresh();
    }, intervalMs);

    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [router, intervalMs]);

  return null;
}
