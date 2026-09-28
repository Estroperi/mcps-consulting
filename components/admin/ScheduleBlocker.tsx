"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { BOOKABLE_SLOTS } from "@/lib/schedule/slots";
import { requestsOn } from "@/lib/schedule/preferred";
import { manilaInstant, manilaYmd } from "@/lib/time/manila";
import type { Booking } from "@/lib/db/store";
import { IconArrowRight } from "@/components/icons/Icon";

/**
 * Take time off the calendar without waiting for someone to request it.
 *
 * This lives inside the bookings calendar now, not in a card of its own
 * under it with a running list of everything blocked. The client asked
 * for the list to go: the calendar already shows every closed day and
 * slot, and reopening one is done by clicking that day. Blocking a whole
 * day is the common case (leave, a conference), so it's the default.
 *
 * Time with a booking request on it can't be blocked (the team's call,
 * 29 September 2026): its slots are locked here, and a day with any
 * request on it can only have its other slots blocked. The endpoint
 * holds the same rule.
 */
export function BlockTimeForm({
  initialDate = "",
  bookings = [],
  onDone,
}: {
  initialDate?: string;
  /** Every booking — to see which times already have a request on them. */
  bookings?: Booking[];
  onDone: (message: string) => void;
}) {
  const router = useRouter();
  const [date, setDate] = React.useState(initialDate);
  const [wholeDay, setWholeDay] = React.useState(true);
  const [times, setTimes] = React.useState<string[]>([]);
  const [reason, setReason] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => setDate(initialDate), [initialDate]);

  const today = manilaYmd();
  const dateOk = Boolean(manilaInstant(date)) && date >= today;
  const requests = React.useMemo(
    () => (dateOk ? requestsOn(bookings, date) : []),
    [bookings, date, dateOk],
  );
  const requested = new Set(requests.flatMap((r) => r.times));
  const dayHasRequests = requests.length > 0;
  const gone = (t: string) => (manilaInstant(date, t)?.getTime() ?? 0) <= Date.now();
  const locked = (t: string) => requested.has(t) || gone(t);

  // A day with a request on it can't be closed whole — only its free slots.
  React.useEffect(() => {
    if (dayHasRequests) setWholeDay(false);
  }, [dayHasRequests]);
  // A slot picked on one date may be locked on the next one chosen.
  React.useEffect(() => {
    setTimes((prev) => prev.filter((t) => !locked(t)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, requests.length]);

  const valid =
    dateOk && (wholeDay ? !dayHasRequests : times.filter((t) => !locked(t)).length > 0);

  function toggleTime(t: string) {
    setTimes((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/schedule/blocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date,
          times: wholeDay ? [] : times.filter((t) => !locked(t)),
          reason: reason.trim() || undefined,
        }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.ok) {
        setError(j?.error ?? "Could not block that time — try again.");
        setBusy(false);
        return;
      }
      setBusy(false);
      router.refresh();
      onDone("Blocked — that time is off the calendar.");
    } catch {
      setError("Network error — check your connection.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="rounded-2xl border border-cocoa-700/15 bg-bone-100/50 p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-[0.58rem] font-semibold uppercase tracking-[0.2em] text-ink-400">
            Date
          </span>
          <input
            type="date"
            value={date}
            min={today}
            onChange={(e) => setDate(e.target.value)}
            className="w-full rounded-xl border border-cocoa-700/15 bg-bone-50 px-3 py-2 text-sm text-ink-900 outline-none transition focus:border-maroon-700/50 focus:ring-2 focus:ring-maroon-700/15"
          />
        </label>
        <div>
          <span className="mb-1 block text-[0.58rem] font-semibold uppercase tracking-[0.2em] text-ink-400">
            How much of it
          </span>
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: true, label: "Whole day" },
              { id: false, label: "Certain slots" },
            ].map((opt) => {
              // A day with a request on it can't be closed whole.
              const off = opt.id && dayHasRequests;
              return (
                <button
                  key={String(opt.id)}
                  type="button"
                  disabled={off}
                  onClick={() => setWholeDay(opt.id)}
                  aria-pressed={wholeDay === opt.id}
                  title={off ? "This day has a booking request on it" : undefined}
                  className={cn(
                    "rounded-xl border px-3 py-2 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-40",
                    wholeDay === opt.id
                      ? "border-maroon-700 bg-bone-50 text-ink-900 ring-2 ring-maroon-700/15"
                      : "border-cocoa-700/15 bg-bone-50 text-ink-400 hover:border-maroon-700/40",
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {dayHasRequests ? (
        <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">
          {requests.length === 1 ? "A booking request is" : `${requests.length} booking requests are`}{" "}
          on this day, so it can&rsquo;t be closed whole and the requested
          times are locked. Answer {requests.length === 1 ? "it" : "them"} in
          the list below first, or block only the other slots.
        </p>
      ) : null}

      {!wholeDay ? (
        <div className="mt-3">
          <span className="mb-2 block text-[0.58rem] font-semibold uppercase tracking-[0.2em] text-ink-400">
            Slots to close ({times.filter((t) => !locked(t)).length} picked)
          </span>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
            {BOOKABLE_SLOTS.map((t) => {
              const asked = requested.has(t);
              const past = !asked && dateOk && gone(t);
              return (
                <button
                  key={t}
                  type="button"
                  disabled={asked || past}
                  onClick={() => toggleTime(t)}
                  aria-pressed={times.includes(t)}
                  title={
                    asked
                      ? "A booking request is on this time — answer it first"
                      : past
                        ? "This time has already passed"
                        : undefined
                  }
                  className={cn(
                    "rounded-lg border px-2 py-1.5 text-[0.68rem] font-medium tabular-nums transition",
                    asked
                      ? "cursor-not-allowed border-amber-300 bg-amber-50 text-amber-900/70"
                      : past
                        ? "cursor-not-allowed border-cocoa-700/10 bg-bone-100 text-ink-400/60"
                        : times.includes(t)
                          ? "border-cocoa-900 bg-cocoa-900 text-cream-50"
                          : "border-cocoa-700/15 bg-bone-50 text-ink-900 hover:border-maroon-700/40",
                  )}
                >
                  {to12h(t)}
                </button>
              );
            })}
          </div>
          {requested.size > 0 ? (
            <p className="mt-2 inline-flex items-center gap-1.5 text-[0.65rem] text-ink-400">
              <span aria-hidden className="h-2.5 w-2.5 rounded-sm border border-amber-300 bg-amber-50" />
              Has a booking request — can&rsquo;t be blocked
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="mt-3 flex flex-wrap items-end gap-2">
        <label className="block min-w-[14rem] flex-1">
          <span className="mb-1 block text-[0.58rem] font-semibold uppercase tracking-[0.2em] text-ink-400">
            Reason (optional — shown on the calendar)
          </span>
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={300}
            placeholder="e.g. Client offsite in Cebu"
            className="w-full rounded-xl border border-cocoa-700/15 bg-bone-50 px-3 py-2 text-sm text-ink-900 outline-none transition focus:border-maroon-700/50 focus:ring-2 focus:ring-maroon-700/15"
          />
        </label>
        <button
          type="submit"
          disabled={!valid || busy}
          className="inline-flex items-center gap-1.5 rounded-full bg-maroon-800 px-5 py-2.5 text-xs font-medium text-cream-50 shadow-soft transition hover:bg-maroon-700 disabled:opacity-40"
        >
          {busy ? "Blocking…" : "Block this time"}
          <IconArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {error ? (
        <p role="alert" className="mt-2 text-xs font-medium text-maroon-800">
          {error}
        </p>
      ) : null}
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
