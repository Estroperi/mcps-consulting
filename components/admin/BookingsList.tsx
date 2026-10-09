"use client";

import * as React from "react";
import type { Booking } from "@/lib/db/store";
import { BookingRow } from "@/components/admin/BookingRow";
import { hasLapsed } from "@/lib/schedule/preferred";
import { cn } from "@/lib/utils";

type Tab = "all" | "pending" | "approved" | "rejected";

/** Waiting on an answer — an expired request isn't: its date has gone by. */
const waiting = (b: Booking) => b.status === "pending" && !hasLapsed(b);

const TABS: { id: Tab; label: string; match: (b: Booking) => boolean }[] = [
  { id: "all", label: "All", match: () => true },
  { id: "pending", label: "Pending", match: waiting },
  // Completed sessions were approved first; they belong with the approved.
  { id: "approved", label: "Approved", match: (b) => b.status === "confirmed" || b.status === "completed" },
  { id: "rejected", label: "Rejected", match: (b) => b.status === "rejected" },
];

/**
 * The calendar's day list asks for a request by firing this with its id:
 * the list switches to the tab it's on, scrolls to it and flashes it.
 */
export const FOCUS_BOOKING_EVENT = "mcps:focus-booking";

export function focusBooking(id: string) {
  window.dispatchEvent(new CustomEvent(FOCUS_BOOKING_EVENT, { detail: id }));
}

/**
 * The requests, sorted into All / Pending / Approved / Rejected.
 *
 * Pending is the tab that matters: it's where a request waits until
 * someone answers it, and the count on it is there so none is forgotten.
 * It opens on Pending when anything is waiting, and lists the soonest
 * first — the one that needs an answer soonest. The other tabs are a
 * record, newest first.
 */
export function BookingsList({ bookings }: { bookings: Booking[] }) {
  const pendingCount = bookings.filter(waiting).length;
  const [tab, setTab] = React.useState<Tab>(pendingCount > 0 ? "pending" : "all");
  const [focused, setFocused] = React.useState<string | null>(null);

  React.useEffect(() => {
    function onFocus(e: Event) {
      const id = (e as CustomEvent<string>).detail;
      const b = bookings.find((x) => x.id === id);
      if (!b) return;
      const home = TABS.find((t) => t.id !== "all" && t.match(b))?.id ?? "all";
      setTab(home);
      setFocused(id);
      // After the tab has rendered the row.
      window.requestAnimationFrame(() =>
        document
          .getElementById(`booking-${id}`)
          ?.scrollIntoView({ behavior: "smooth", block: "start" }),
      );
      window.setTimeout(() => setFocused((f) => (f === id ? null : f)), 2600);
    }
    window.addEventListener(FOCUS_BOOKING_EVENT, onFocus);
    return () => window.removeEventListener(FOCUS_BOOKING_EVENT, onFocus);
  }, [bookings]);

  const active = TABS.find((t) => t.id === tab)!;
  const at = (b: Booking) => new Date(b.scheduled_at).getTime();
  const list = bookings.filter(active.match).sort((a, b) => {
    // Waiting requests first, soonest first; everything else newest first.
    const ap = waiting(a) ? 0 : 1;
    const bp = waiting(b) ? 0 : 1;
    if (ap !== bp) return ap - bp;
    return ap === 0 ? at(a) - at(b) : at(b) - at(a);
  });

  return (
    <section className="mt-6">
      <div role="tablist" aria-label="Booking status" className="flex w-fit flex-wrap gap-1.5 rounded-3xl border border-cocoa-700/10 bg-bone-50 p-1.5 shadow-soft">
        {TABS.map((t) => {
          const n = bookings.filter(t.match).length;
          const on = t.id === tab;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setTab(t.id)}
              className={cn(
                "inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-sm font-medium transition",
                on ? "bg-maroon-800 text-cream-50" : "text-ink-900 hover:bg-bone-100 hover:text-maroon-800",
              )}
            >
              {t.label}
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[0.6rem] font-bold tabular-nums",
                  on
                    ? "bg-cream-50/20 text-cream-50"
                    : t.id === "pending" && n > 0
                      ? "bg-gold-500/25 text-cocoa-900"
                      : "bg-bone-100 text-ink-400",
                )}
              >
                {n}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-4 space-y-3">
        {list.length === 0 ? (
          <p className="rounded-2xl border-2 border-dashed border-maroon-700/20 bg-bone-50/60 p-6 text-center text-sm text-ink-400">
            {tab === "pending" ? "Nothing waiting — every request has an answer." : "Nothing here."}
          </p>
        ) : (
          list.map((b) => <BookingRow key={b.id} booking={b} highlight={b.id === focused} />)
        )}
      </div>
    </section>
  );
}
