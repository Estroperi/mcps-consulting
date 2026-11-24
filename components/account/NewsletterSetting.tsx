"use client";

import * as React from "react";
import { IconCheck } from "@/components/icons/Icon";
import { cn } from "@/lib/utils";

/**
 * Manage Profile → Newsletter: subscribe or unsubscribe the account's own
 * address. The newsletter box elsewhere hides once you're subscribed, so
 * this is the way out (client, 25 November 2026).
 */
export function NewsletterSetting() {
  const [subscribed, setSubscribed] = React.useState<boolean | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [note, setNote] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetch("/api/newsletter/subscribe", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => setSubscribed(Boolean(j?.subscribed)))
      .catch(() => setSubscribed(false));
  }, []);

  async function toggle() {
    if (subscribed === null) return;
    setBusy(true);
    setNote(null);
    try {
      const res = await fetch("/api/newsletter/subscribe", subscribed
        ? { method: "DELETE" }
        : {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ source: "manage-profile" }),
          });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.ok) throw new Error(j?.error ?? "Couldn't save that. Please try again.");
      setSubscribed(!subscribed);
      setNote(subscribed ? "You've unsubscribed." : "You're subscribed.");
    } catch (e) {
      setNote(e instanceof Error ? e.message : "Couldn't save that.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="text-sm text-ink-700" aria-live="polite">
        {note ?? (subscribed === null ? "" : subscribed ? "You're subscribed." : "You're not subscribed.")}
      </span>
      <button
        type="button"
        onClick={toggle}
        disabled={busy || subscribed === null}
        className={cn(
          "inline-flex min-h-[2.5rem] items-center gap-1.5 rounded-full px-4 text-sm font-medium transition disabled:opacity-50",
          "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-maroon-700/30",
          subscribed
            ? "border border-cocoa-700/20 text-ink-900 hover:border-maroon-700/50"
            : "bg-maroon-800 text-cream-50 hover:bg-maroon-700",
        )}
      >
        {busy ? "Saving…" : subscribed ? "Unsubscribe" : (
          <>
            <IconCheck className="h-4 w-4" aria-hidden /> Subscribe
          </>
        )}
      </button>
    </div>
  );
}
