"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { BOOKABLE_SLOTS } from "@/lib/schedule/slots";
import { IconArrowRight } from "@/components/icons/Icon";

/**
 * Take time off the calendar without waiting for someone to request it.
 *
 * This lives inside the bookings calendar now, not in a card of its own
 * under it with a running list of everything blocked. The client asked
 * for the list to go: the calendar already shows every closed day and
 * slot, and reopening one is done by clicking that day. Blocking a whole
 * day is the common case (leave, a conference), so it's the default.
 */
export function BlockTimeForm({
  initialDate = "",
  onDone,
}: {
  initialDate?: string;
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

  const today = new Date().toISOString().slice(0, 10);
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(date) && (wholeDay || times.length > 0);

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
          times: wholeDay ? [] : times,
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
      onDone(
        j.declined > 0
          ? `Blocked. ${j.declined} existing request${j.declined === 1 ? "" : "s"} declined and notified.`
          : "Blocked — that time is off the calendar.",
      );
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
            ].map((opt) => (
              <button
                key={String(opt.id)}
                type="button"
                onClick={() => setWholeDay(opt.id)}
                aria-pressed={wholeDay === opt.id}
                className={cn(
                  "rounded-xl border px-3 py-2 text-xs font-medium transition",
                  wholeDay === opt.id
                    ? "border-maroon-700 bg-bone-50 text-ink-900 ring-2 ring-maroon-700/15"
                    : "border-cocoa-700/15 bg-bone-50 text-ink-400 hover:border-maroon-700/40",
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {!wholeDay ? (
        <div className="mt-3">
          <span className="mb-2 block text-[0.58rem] font-semibold uppercase tracking-[0.2em] text-ink-400">
            Slots to close ({times.length} picked)
          </span>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
            {BOOKABLE_SLOTS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => toggleTime(t)}
                aria-pressed={times.includes(t)}
                className={cn(
                  "rounded-lg border px-2 py-1.5 text-[0.68rem] font-medium tabular-nums transition",
                  times.includes(t)
                    ? "border-cocoa-900 bg-cocoa-900 text-cream-50"
                    : "border-cocoa-700/15 bg-bone-50 text-ink-900 hover:border-maroon-700/40",
                )}
              >
                {to12h(t)}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="mt-3 flex flex-wrap items-end gap-2">
        <label className="block min-w-[14rem] flex-1">
          <span className="mb-1 block text-[0.58rem] font-semibold uppercase tracking-[0.2em] text-ink-400">
            Reason (optional — sent to anyone whose request is declined)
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
