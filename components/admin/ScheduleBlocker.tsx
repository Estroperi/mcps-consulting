"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { BOOKABLE_SLOTS } from "@/lib/schedule/slots";
import { requestsOn } from "@/lib/schedule/preferred";
import { manilaInstant } from "@/lib/time/manila";
import type { Booking, ScheduleBlock } from "@/lib/db/store";
import { IconArrowRight } from "@/components/icons/Icon";

/**
 * Block Schedule, for the date opened on the bookings calendar.
 *
 * The client's list of 10 October 2026 made this one button on the day
 * itself: no date to pick (the date is the one opened) and no reason to
 * type — only whether it's the whole day or certain slots.
 *
 *   - Slots already blocked show greyed out; clicking one reopens it.
 *   - Slots someone has asked for keep a yellow border and can't be
 *     blocked (the team's rule of 29 September 2026).
 *   - Once any slot is blocked the whole day can't be — reopen the slots
 *     first. A day blocked whole is reopened from the day list, and this
 *     form isn't offered until it is.
 *
 * The endpoint holds the same rules.
 */
export function BlockScheduleForm({
  date,
  bookings,
  blocks,
  onDone,
  onCancel,
}: {
  /** "YYYY-MM-DD", Manila. */
  date: string;
  /** Every booking — to see which times already have a request on them. */
  bookings: Booking[];
  /** What is already blocked on this date. */
  blocks: ScheduleBlock[];
  onDone: (message: string) => void;
  onCancel: () => void;
}) {
  const router = useRouter();
  const requests = React.useMemo(() => requestsOn(bookings, date), [bookings, date]);
  const requested = new Set(requests.flatMap((r) => r.times));
  const blockedAt = new Map(
    blocks.filter((b) => b.time !== null).map((b) => [b.time as string, b.id]),
  );
  const hasSlotBlocks = blockedAt.size > 0;
  const wholeOff = requests.length > 0 || hasSlotBlocks;

  const [wholeDay, setWholeDay] = React.useState(!wholeOff);
  const [times, setTimes] = React.useState<string[]>([]);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (wholeOff) setWholeDay(false);
  }, [wholeOff]);

  const gone = (t: string) => (manilaInstant(date, t)?.getTime() ?? 0) <= Date.now();
  const valid = wholeDay ? !wholeOff : times.length > 0;

  function toggleTime(t: string) {
    setTimes((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
  }

  async function reopen(t: string) {
    const id = blockedAt.get(t);
    if (!id) return;
    setBusy(t);
    setError(null);
    try {
      const res = await fetch(`/api/admin/schedule/blocks/${id}`, { method: "DELETE" });
      if (!res.ok) setError("Couldn't reopen that time — try again.");
      router.refresh();
    } catch {
      setError("Network error — check your connection.");
    } finally {
      setBusy(null);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid) return;
    setBusy("submit");
    setError(null);
    try {
      const res = await fetch("/api/admin/schedule/blocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, times: wholeDay ? [] : times }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.ok) {
        setError(j?.error ?? "Could not block that time — try again.");
        return;
      }
      setTimes([]);
      router.refresh();
      onDone(wholeDay ? "Blocked the whole day." : `Blocked ${times.length} slot${times.length === 1 ? "" : "s"}.`);
    } catch {
      setError("Network error — check your connection.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        {[
          { id: true, label: "Whole day" },
          { id: false, label: "Certain slots" },
        ].map((opt) => {
          const off = opt.id && wholeOff;
          return (
            <button
              key={String(opt.id)}
              type="button"
              disabled={off}
              onClick={() => setWholeDay(opt.id)}
              aria-pressed={wholeDay === opt.id}
              title={
                off
                  ? hasSlotBlocks
                    ? "Some slots are already blocked — reopen them first"
                    : "This day has a booking request on it"
                  : undefined
              }
              className={cn(
                "rounded-xl border px-3 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40",
                wholeDay === opt.id
                  ? "border-maroon-700 bg-white text-ink-900 ring-2 ring-maroon-700/15"
                  : "border-cocoa-700/15 bg-white text-ink-400 hover:border-maroon-700/40",
              )}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {wholeOff ? (
        <p className="text-[0.7rem] text-ink-400">
          {hasSlotBlocks
            ? "Some slots on this day are already blocked, so the whole day can't be — reopen them below first."
            : "This day has a booking request on it, so only the free slots can be blocked."}
        </p>
      ) : null}

      {!wholeDay ? (
        <div>
          <div className="grid grid-cols-4 gap-1.5">
            {BOOKABLE_SLOTS.map((t) => {
              const asked = requested.has(t);
              const isBlocked = blockedAt.has(t);
              const past = gone(t);
              const picked = times.includes(t);
              return (
                <button
                  key={t}
                  type="button"
                  disabled={asked || (past && !isBlocked) || busy !== null}
                  onClick={() => (isBlocked ? reopen(t) : toggleTime(t))}
                  aria-pressed={picked}
                  title={
                    isBlocked
                      ? "Blocked — click to reopen"
                      : asked
                        ? "A booking request is on this time — it can't be blocked"
                        : past
                          ? "This time has already passed"
                          : undefined
                  }
                  className={cn(
                    "rounded-lg border px-1.5 py-1.5 text-[0.68rem] font-semibold tabular-nums transition",
                    isBlocked
                      ? "border-cocoa-700/20 bg-cocoa-900/15 text-ink-400 line-through decoration-ink-400/60 hover:bg-cocoa-900/5 hover:text-ink-900 hover:no-underline"
                      : asked
                        ? "cursor-not-allowed border-2 border-amber-400 bg-amber-50 text-amber-900"
                        : past
                          ? "cursor-not-allowed border-cocoa-700/10 bg-bone-100 text-ink-400/50"
                          : picked
                            ? "border-cocoa-900 bg-cocoa-900 text-cream-50"
                            : "border-cocoa-700/15 bg-white text-ink-900 hover:border-maroon-700/40",
                  )}
                >
                  {busy === t ? "…" : to12h(t)}
                </button>
              );
            })}
          </div>
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[0.62rem] text-ink-400">
            <span className="inline-flex items-center gap-1">
              <span aria-hidden className="h-2.5 w-2.5 rounded-sm border border-cocoa-700/20 bg-cocoa-900/15" />
              Blocked — click to reopen
            </span>
            <span className="inline-flex items-center gap-1">
              <span aria-hidden className="h-2.5 w-2.5 rounded-sm border-2 border-amber-400 bg-amber-50" />
              Requested — can&rsquo;t be blocked
            </span>
          </div>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="text-xs font-medium text-maroon-800">
          {error}
        </p>
      ) : null}

      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-full border border-cocoa-700/15 bg-white px-4 py-2 text-xs font-medium text-ink-900 transition hover:border-maroon-700/40"
        >
          Done
        </button>
        <button
          type="submit"
          disabled={!valid || busy !== null}
          className="inline-flex items-center gap-1.5 rounded-full bg-maroon-800 px-4 py-2 text-xs font-semibold text-cream-50 shadow-soft transition hover:bg-maroon-700 disabled:opacity-40"
        >
          {busy === "submit"
            ? "Blocking…"
            : wholeDay
              ? "Block whole day"
              : times.length
                ? `Block ${times.length} slot${times.length === 1 ? "" : "s"}`
                : "Block slots"}
          <IconArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </form>
  );
}

export async function reopenBlock(id: string): Promise<void> {
  await fetch(`/api/admin/schedule/blocks/${id}`, { method: "DELETE" });
}

export function to12h(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  const period = (h ?? 0) >= 12 ? "PM" : "AM";
  const hr = (((h ?? 0) + 11) % 12) + 1;
  return `${hr}:${String(m ?? 0).padStart(2, "0")} ${period}`;
}
