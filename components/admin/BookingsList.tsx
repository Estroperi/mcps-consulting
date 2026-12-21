"use client";

import * as React from "react";
import type { Booking } from "@/lib/db/store";
import { BookingRow } from "@/components/admin/BookingRow";
import { hasLapsed, notesWithoutPreferred } from "@/lib/schedule/preferred";
import { splitTopic } from "@/lib/schedule/topics";
import { IconSearch } from "@/components/icons/Icon";
import { cn } from "@/lib/utils";

export type Tab = "pending" | "approved" | "rejected" | "all";

/** Waiting on an answer — an expired request isn't: its date has gone by. */
const waiting = (b: Booking) => b.status === "pending" && !hasLapsed(b);
/** Nothing left to do with it — shown faded, at the end of All. */
const closed = (b: Booking) => hasLapsed(b) || b.status === "completed" || b.status === "cancelled";

/**
 * Pending, Approved and Rejected first, All last (client, 10 October
 * 2026) — the three that need looking at, then the whole record. Approved
 * holds only approved requests; completed ones live in All, faded and at
 * the end with the expired ones. All has a search.
 */
const TABS: { id: Tab; label: string; match: (b: Booking) => boolean }[] = [
  { id: "pending", label: "Pending", match: waiting },
  { id: "approved", label: "Approved", match: (b) => b.status === "confirmed" },
  { id: "rejected", label: "Rejected", match: (b) => b.status === "rejected" },
  { id: "all", label: "All", match: () => true },
];

/**
 * The calendar's day list asks for a request by firing this with its id,
 * and the tab it belongs on: the list switches to that tab, scrolls to it
 * and flashes it. A rejection sends the request to the Rejected tab the
 * same way.
 */
export const FOCUS_BOOKING_EVENT = "mcps:focus-booking";

export function focusBooking(id: string, tab?: Tab) {
  window.dispatchEvent(new CustomEvent(FOCUS_BOOKING_EVENT, { detail: { id, tab } }));
}

export function BookingsList({
  bookings,
  gcalReady = false,
}: {
  bookings: Booking[];
  gcalReady?: boolean;
}) {
  const [tab, setTab] = React.useState<Tab>("pending");
  const [focused, setFocused] = React.useState<string | null>(null);
  const [query, setQuery] = React.useState("");

  React.useEffect(() => {
    function onFocus(e: Event) {
      const { id, tab: wanted } = (e as CustomEvent<{ id: string; tab?: Tab }>).detail;
      const b = bookings.find((x) => x.id === id);
      const home = wanted ?? (b ? TABS.find((t) => t.id !== "all" && t.match(b))?.id : undefined) ?? "all";
      setTab(home);
      setQuery("");
      setFocused(id);
      // The row may only exist once the page has refreshed (a rejection
      // moves it to another tab), so look for it for a moment.
      let tries = 0;
      const find = () => {
        const el = document.getElementById(`booking-${id}`);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
        else if (tries++ < 20) window.setTimeout(find, 100);
      };
      window.requestAnimationFrame(find);
      window.setTimeout(() => setFocused((f) => (f === id ? null : f)), 3200);
    }
    window.addEventListener(FOCUS_BOOKING_EVENT, onFocus);
    return () => window.removeEventListener(FOCUS_BOOKING_EVENT, onFocus);
  }, [bookings]);

  const active = TABS.find((t) => t.id === tab)!;
  const at = (b: Booking) => new Date(b.scheduled_at).getTime();
  const q = query.trim().toLowerCase();
  const list = bookings
    .filter(active.match)
    .filter((b) => {
      if (tab !== "all" || !q) return true;
      const topic = splitTopic(notesWithoutPreferred(b.notes)).topic ?? "";
      return [b.name, b.email, b.organization ?? "", topic, b.status].some((v) =>
        v.toLowerCase().includes(q),
      );
    })
    .sort((a, b) => {
      // In All, the finished ones sink to the end.
      if (tab === "all") {
        const ac = closed(a) ? 1 : 0;
        const bc = closed(b) ? 1 : 0;
        if (ac !== bc) return ac - bc;
      }
      // Waiting requests first, soonest first; everything else newest first.
      const ap = waiting(a) ? 0 : 1;
      const bp = waiting(b) ? 0 : 1;
      if (ap !== bp) return ap - bp;
      return ap === 0 ? at(a) - at(b) : at(b) - at(a);
    });

  return (
    <section className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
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
                    "rounded-full px-1.5 py-0.5 text-[0.7rem] font-bold tabular-nums",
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
        {tab === "all" ? (
          <label className="relative block w-full sm:w-72">
            <span className="sr-only">Search bookings</span>
            <IconSearch className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, email, company, topic"
              className="w-full rounded-full border border-cocoa-700/15 bg-white py-2.5 pl-10 pr-4 text-sm text-ink-900 outline-none transition focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10"
            />
          </label>
        ) : null}
      </div>

      <div className="mt-4 space-y-3">
        {list.length === 0 ? (
          <p className="rounded-2xl border-2 border-dashed border-maroon-700/20 bg-bone-50/60 p-6 text-center text-sm text-ink-400">
            {q
              ? "No booking matches that search."
              : tab === "pending"
                ? "No pending requests."
                : "Nothing here."}
          </p>
        ) : (
          list.map((b) => (
            <BookingRow
              key={b.id}
              booking={b}
              gcalReady={gcalReady}
              highlight={b.id === focused}
              faded={tab === "all" && closed(b)}
            />
          ))
        )}
      </div>
    </section>
  );
}
