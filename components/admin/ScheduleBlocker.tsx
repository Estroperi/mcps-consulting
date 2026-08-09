"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import type { ScheduleBlock } from "@/lib/db/store";
import { cn } from "@/lib/utils";
import {
  IconPlus,
  IconClose,
  IconCheck,
  IconCalendar,
  IconArrowRight,
} from "@/components/icons/Icon";

/** Mirrors the customer picker in components/schedule/TimeSlots.tsx. */
const SLOTS = [
  "08:00", "08:30", "09:00", "09:30", "10:00", "10:30",
  "11:00", "11:30",
  "13:00", "13:30", "14:00", "14:30", "15:00", "15:30",
  "16:00", "16:30",
];

/**
 * Take time off the calendar without waiting for someone to request it.
 *
 * Approve and decline are answers to a customer; this is the third
 * thing the team needs — saying "I'm not available" up front, so the
 * slot never gets offered in the first place. Blocking a whole day is
 * the common case (leave, a conference), so it's the default.
 */
export function ScheduleBlocker({ blocks }: { blocks: ScheduleBlock[] }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [date, setDate] = React.useState("");
  const [wholeDay, setWholeDay] = React.useState(true);
  const [times, setTimes] = React.useState<string[]>([]);
  const [reason, setReason] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState<string | null>(null);

  const today = new Date().toISOString().slice(0, 10);
  const valid =
    /^\d{4}-\d{2}-\d{2}$/.test(date) && (wholeDay || times.length > 0);

  function toggleTime(t: string) {
    setTimes((prev) =>
      prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t],
    );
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
      setDone(
        j.declined > 0
          ? `Blocked. ${j.declined} existing request${j.declined === 1 ? "" : "s"} declined and notified.`
          : "Blocked — that time is off the calendar.",
      );
      setBusy(false);
      setOpen(false);
      setDate("");
      setTimes([]);
      setReason("");
      setWholeDay(true);
      router.refresh();
      setTimeout(() => setDone(null), 7000);
    } catch {
      setError("Network error — check your connection.");
      setBusy(false);
    }
  }

  async function unblock(id: string) {
    await fetch(`/api/admin/schedule/blocks/${id}`, { method: "DELETE" });
    router.refresh();
  }

  // One row per date, so a day with six blocked slots reads as one line.
  const byDate = new Map<string, ScheduleBlock[]>();
  for (const b of blocks) {
    const list = byDate.get(b.date) ?? [];
    list.push(b);
    byDate.set(b.date, list);
  }

  return (
    <section className="card mt-6 p-6 md:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="inline-flex items-center gap-2 font-display text-xl text-ink-900">
            <IconCalendar className="h-5 w-5 text-maroon-800" />
            Blocked time
          </h2>
          <p className="mt-1 max-w-xl text-sm text-ink-400">
            Close off dates you&rsquo;re not available. Blocked time vanishes
            from the customer&rsquo;s picker straight away, and anyone already
            holding a request in it is declined and told to rebook.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium transition",
            open
              ? "bg-cocoa-900 text-cream-50"
              : "bg-maroon-800 text-cream-50 shadow-soft hover:-translate-y-0.5 hover:bg-maroon-700",
          )}
        >
          {open ? (
            <IconClose className="h-3.5 w-3.5" />
          ) : (
            <IconPlus className="h-3.5 w-3.5" />
          )}
          {open ? "Cancel" : "Block time"}
        </button>
      </div>

      <AnimatePresence>
        {done ? (
          <motion.p
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-maroon-50 px-3 py-1.5 text-xs font-medium text-maroon-800"
          >
            <IconCheck className="h-3.5 w-3.5" />
            {done}
          </motion.p>
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {open ? (
          <motion.form
            onSubmit={submit}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22 }}
            className="overflow-hidden"
          >
            <div className="mt-5 rounded-2xl border border-cocoa-700/15 bg-bone-100/50 p-5">
              <div className="grid gap-4 sm:grid-cols-2">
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
                <div className="mt-4">
                  <span className="mb-2 block text-[0.58rem] font-semibold uppercase tracking-[0.2em] text-ink-400">
                    Slots to close ({times.length} picked)
                  </span>
                  <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                    {SLOTS.map((t) => (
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

              <label className="mt-4 block">
                <span className="mb-1 block text-[0.58rem] font-semibold uppercase tracking-[0.2em] text-ink-400">
                  Reason (optional)
                </span>
                <input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  maxLength={300}
                  placeholder="e.g. Client offsite in Cebu"
                  className="w-full rounded-xl border border-cocoa-700/15 bg-bone-50 px-3 py-2 text-sm text-ink-900 outline-none transition focus:border-maroon-700/50 focus:ring-2 focus:ring-maroon-700/15"
                />
                <span className="mt-1 block text-[0.62rem] text-ink-400">
                  Sent to anyone whose request has to be declined. Keep it
                  something you&rsquo;d say to a client.
                </span>
              </label>

              {error ? (
                <p role="alert" className="mt-3 text-xs font-medium text-maroon-800">
                  {error}
                </p>
              ) : null}

              <div className="mt-4 flex justify-end border-t border-cocoa-700/10 pt-4">
                <button
                  type="submit"
                  disabled={!valid || busy}
                  className="inline-flex items-center gap-1.5 rounded-full bg-maroon-800 px-5 py-2 text-xs font-medium text-cream-50 shadow-soft transition hover:-translate-y-0.5 hover:bg-maroon-700 disabled:translate-y-0 disabled:opacity-40"
                >
                  {busy ? "Blocking…" : "Block this time"}
                  <IconArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </motion.form>
        ) : null}
      </AnimatePresence>

      {/* What's currently closed */}
      {byDate.size === 0 ? (
        <p className="mt-5 rounded-2xl border border-cocoa-700/10 bg-bone-50 p-4 text-xs text-ink-400">
          Nothing blocked ahead — the whole working calendar is open.
        </p>
      ) : (
        <ul className="mt-5 divide-y divide-cocoa-700/8 overflow-hidden rounded-2xl border border-cocoa-700/10 bg-bone-50">
          {[...byDate.entries()].map(([d, list]) => {
            const full = list.find((b) => b.time === null);
            const slots = list
              .filter((b) => b.time !== null)
              .sort((a, b) => (a.time ?? "").localeCompare(b.time ?? ""));
            return (
              <li
                key={d}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink-900">
                    {new Date(`${d}T00:00:00`).toLocaleDateString("en-US", {
                      weekday: "long",
                      month: "long",
                      day: "numeric",
                    })}
                  </p>
                  <p className="text-xs text-ink-400">
                    {full
                      ? "Closed all day"
                      : slots.map((s) => to12h(s.time!)).join(", ")}
                    {list[0]?.reason ? ` · ${list[0].reason}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(full ? [full] : slots).map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => unblock(b.id)}
                      className="inline-flex items-center gap-1 rounded-full border border-cocoa-700/15 px-2.5 py-1 text-[0.6rem] font-semibold uppercase tracking-[0.14em] text-cocoa-700 transition hover:border-maroon-700 hover:text-maroon-800"
                    >
                      <IconClose className="h-3 w-3" />
                      {b.time === null ? "Reopen day" : to12h(b.time)}
                    </button>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function to12h(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  const period = (h ?? 0) >= 12 ? "PM" : "AM";
  const hr = (((h ?? 0) + 11) % 12) + 1;
  return `${hr}:${String(m ?? 0).padStart(2, "0")} ${period}`;
}
