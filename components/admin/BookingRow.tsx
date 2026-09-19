"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { type Booking } from "@/lib/db/store";
import { cn } from "@/lib/utils";
import {
  preferredTimesOf,
  localHHMM,
  notesWithoutPreferred,
  to12h,
} from "@/lib/schedule/preferred";
import {
  IconCheck,
  IconClose,
  IconChevronDown,
  IconArrowRight,
  IconChat,
} from "@/components/icons/Icon";

const STATUSES = ["pending", "confirmed", "rejected", "cancelled", "completed"] as const;
type Status = (typeof STATUSES)[number];

const statusStyle: Record<Status, string> = {
  pending: "bg-gold-500/15 text-cocoa-900 ring-gold-500/30",
  confirmed: "bg-maroon-50 text-maroon-800 ring-maroon-700/20",
  rejected: "bg-cocoa-900 text-cream-50",
  cancelled: "bg-bone-100 text-ink-400 ring-cocoa-700/10",
  completed: "bg-bone-100 text-cocoa-700 ring-cocoa-700/10",
};

export function BookingRow({ booking }: { booking: Booking & { meeting_link?: string; meeting_provider?: string; rejection_reason?: string } }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [meeting, setMeeting] = React.useState(booking.meeting_link ?? "");
  const [provider, setProvider] = React.useState<"zoom" | "meet" | "other">(
    (booking.meeting_provider as "zoom" | "meet" | "other") ?? "meet",
  );
  const [reason, setReason] = React.useState("");
  const [busy, setBusy] = React.useState<null | string>(null);
  const [error, setError] = React.useState<string | null>(null);

  async function patch(payload: Record<string, unknown>, label: string) {
    setBusy(label);
    setError(null);
    try {
      const res = await fetch(`/api/admin/bookings/${booking.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.ok) {
        setError(j?.error ?? "Update failed");
        setBusy(null);
        return;
      }
      router.refresh();
      setBusy(null);
    } catch {
      setError("Network error");
      setBusy(null);
    }
  }

  const picks = preferredTimesOf(booking);
  const current = localHHMM(booking.scheduled_at);
  const notes = notesWithoutPreferred(booking.notes);

  const when = new Date(booking.scheduled_at).toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

  return (
    <article className="rounded-2xl border border-cocoa-700/8 bg-bone-50 p-5 transition-shadow hover:shadow-soft">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium text-ink-900">{booking.name}</p>
          <p className="text-xs text-ink-400">{booking.email}</p>
          {booking.organization ? (
            <p className="mt-0.5 text-xs text-ink-400">{booking.organization}</p>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-3 text-right">
          <div>
            <p className="text-sm font-medium text-maroon-800">{when}</p>
            <p className="text-[0.65rem] uppercase tracking-[0.18em] text-ink-400">
              {booking.type} · {booking.duration_minutes} min
            </p>
          </div>
          <span
            className={cn(
              "rounded-full px-2.5 py-0.5 text-[0.6rem] font-bold uppercase tracking-[0.18em] ring-1",
              statusStyle[booking.status as Status],
            )}
          >
            {booking.status}
          </span>
        </div>
      </div>

      {notes ? (
        <p className="mt-4 rounded-xl bg-bone-100 px-3 py-2 text-xs italic text-ink-700">
          “{notes}”
        </p>
      ) : null}

      {/* The customer's three picks. The booking holds the first; the
          admin confirms whichever one works, and the request moves to it.
          Only offered while there is still a decision to make. */}
      {picks.length > 0 && (booking.status === "pending" || booking.status === "confirmed") ? (
        <div className="mt-4">
          <p className="text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-ink-400">
            Customer&rsquo;s preferred times
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {picks.map((t, i) => {
              const holding = t === current;
              const label =
                booking.status === "pending"
                  ? holding
                    ? `Confirm ${to12h(t)}`
                    : `Confirm ${to12h(t)} instead`
                  : holding
                    ? `${to12h(t)} · booked`
                    : `Move to ${to12h(t)}`;
              return (
                <button
                  key={t}
                  type="button"
                  disabled={!!busy || (booking.status === "confirmed" && holding)}
                  onClick={() =>
                    patch(
                      booking.status === "pending"
                        ? { time: t, status: "confirmed" }
                        : { time: t },
                      `time-${t}`,
                    )
                  }
                  className={cn(
                    "inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition disabled:opacity-60",
                    holding
                      ? "border-maroon-700 bg-maroon-50 text-maroon-800"
                      : "border-cocoa-700/15 bg-white text-cocoa-700 hover:border-maroon-700/40",
                  )}
                >
                  <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-gold-500/80 text-[0.6rem] font-bold text-cocoa-900">
                    {i + 1}
                  </span>
                  {busy === `time-${t}` ? "Saving…" : label}
                </button>
              );
            })}
          </div>
          {/* The Manage panel shows errors when it's open; here only when it
              isn't, so one failure isn't reported twice. */}
          {error && !open ? (
            <p className="mt-2 text-xs text-maroon-800">{error}</p>
          ) : null}
        </div>
      ) : null}

      {/* Quick actions */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {booking.status !== "confirmed" ? (
          <button
            type="button"
            onClick={() => patch({ status: "confirmed" }, "confirm")}
            disabled={!!busy}
            className="inline-flex items-center gap-1.5 rounded-full bg-maroon-800 px-4 py-1.5 text-xs font-medium text-cream-50 hover:bg-maroon-700 disabled:opacity-50"
          >
            <IconCheck className="h-3.5 w-3.5" />
            {busy === "confirm" ? "Confirming…" : "Confirm"}
          </button>
        ) : null}

        {booking.status !== "completed" ? (
          <button
            type="button"
            onClick={() => patch({ status: "completed" }, "complete")}
            disabled={!!busy}
            className="inline-flex items-center gap-1.5 rounded-full border border-cocoa-700/15 bg-bone-50 px-4 py-1.5 text-xs font-medium text-cocoa-700 hover:border-maroon-700/40 disabled:opacity-50"
          >
            Mark complete
          </button>
        ) : null}

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-maroon-800"
        >
          {open ? "Close" : "Manage"}
          <IconChevronDown
            className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")}
          />
        </button>
      </div>

      <AnimatePresence>
        {open ? (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22 }}
            className="overflow-hidden"
          >
            <div className="mt-4 space-y-4 border-t border-cocoa-700/5 pt-4">
              {/* Meeting link */}
              <div>
                <label className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-400">
                  Meeting link
                </label>
                <div className="mt-2 flex flex-wrap items-stretch gap-2">
                  <select
                    value={provider}
                    onChange={(e) =>
                      setProvider(e.target.value as "zoom" | "meet" | "other")
                    }
                    className="rounded-2xl border border-cocoa-700/15 bg-white px-3 py-2 text-sm"
                  >
                    <option value="meet">Google Meet</option>
                    <option value="zoom">Zoom</option>
                    <option value="other">Other</option>
                  </select>
                  <input
                    type="url"
                    value={meeting}
                    onChange={(e) => setMeeting(e.target.value)}
                    placeholder="https://meet.google.com/abc-defg-hij"
                    className="flex-1 rounded-2xl border border-cocoa-700/15 bg-white px-4 py-2 text-sm outline-none focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      patch(
                        { meeting_link: meeting, meeting_provider: provider },
                        "link",
                      )
                    }
                    disabled={!meeting || !!busy}
                    className="inline-flex items-center gap-1.5 rounded-full bg-maroon-800 px-4 py-2 text-xs font-medium text-cream-50 disabled:opacity-50"
                  >
                    <IconChat className="h-3.5 w-3.5" />
                    {busy === "link" ? "Saving…" : "Save link"}
                  </button>
                </div>
                <p className="mt-1.5 text-[0.65rem] text-ink-400">
                  Saving fires a "session_link_ready" notification to the client.
                </p>
              </div>

              {/* Reject */}
              <div>
                <label className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-400">
                  Reject with a reason
                </label>
                <div className="mt-2 flex flex-wrap items-stretch gap-2">
                  <input
                    type="text"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="e.g., Coach Tina is in a workshop that day"
                    className="flex-1 rounded-2xl border border-cocoa-700/15 bg-white px-4 py-2 text-sm outline-none focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      patch(
                        {
                          status: "rejected",
                          rejection_reason: reason,
                        },
                        "reject",
                      )
                    }
                    disabled={!reason || !!busy}
                    className="inline-flex items-center gap-1.5 rounded-full border border-maroon-800 px-4 py-2 text-xs font-medium text-maroon-800 disabled:opacity-50"
                  >
                    <IconClose className="h-3.5 w-3.5" />
                    {busy === "reject" ? "Rejecting…" : "Reject"}
                  </button>
                </div>
              </div>

              {error ? (
                <p className="text-xs text-maroon-800">{error}</p>
              ) : null}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => patch({ status: "cancelled" }, "cancel")}
                  disabled={!!busy}
                  className="text-[0.65rem] uppercase tracking-[0.22em] text-ink-400 hover:text-maroon-800"
                >
                  <IconArrowRight className="mr-1 inline-block h-3 w-3 rotate-90" />
                  Cancel booking
                </button>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </article>
  );
}
