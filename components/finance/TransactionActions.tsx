"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import type { Payment, PaymentStatus } from "@/lib/db/store";
import { peso } from "@/lib/finance";
import {
  IconCheck,
  IconClose,
  IconArrowRight,
  IconSend,
} from "@/components/icons/Icon";

/**
 * The one place a payment's status changes.
 *
 * Rejecting and refunding always ask for a reason first: the note is
 * what the customer receives in their notification, and it's what the
 * accountant reads six months later when a client disputes a charge.
 * Verifying is one click — the happy path shouldn't be taxed.
 */
export function TransactionActions({
  payment,
  variant = "row",
  onDone,
}: {
  payment: Payment;
  variant?: "row" | "detail";
  /** Fired after a successful write, before the route refreshes. */
  onDone?: (status: PaymentStatus) => void;
}) {
  const router = useRouter();
  const [busy, setBusy] = React.useState<PaymentStatus | "note" | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState<PaymentStatus | null>(null);
  /** Which action is currently collecting a reason. */
  const [prompting, setPrompting] = React.useState<PaymentStatus | null>(null);
  const [reason, setReason] = React.useState("");
  const [note, setNote] = React.useState(payment.notes ?? "");

  const reasonRef = React.useRef<HTMLTextAreaElement>(null);
  React.useEffect(() => {
    if (prompting) reasonRef.current?.focus();
  }, [prompting]);

  async function send(body: Record<string, unknown>, key: PaymentStatus | "note") {
    setBusy(key);
    setError(null);
    try {
      const res = await fetch(`/api/finance/payments/${payment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.ok) {
        setError(j?.error ?? "Update failed — try again.");
        setBusy(null);
        return false;
      }
      if (key !== "note") {
        setDone(key);
        onDone?.(key);
      }
      setPrompting(null);
      setReason("");
      setBusy(null);
      router.refresh();
      return true;
    } catch {
      setError("Network error — check your connection.");
      setBusy(null);
      return false;
    }
  }

  function setStatus(status: PaymentStatus, notes?: string) {
    return send(notes ? { status, notes } : { status }, status);
  }

  /** Reject/refund need a reason; verify goes straight through. */
  function request(status: PaymentStatus) {
    setError(null);
    if (status === "verified") return setStatus(status);
    setPrompting((cur) => (cur === status ? null : status));
  }

  const compact = variant === "row";
  const btn = compact
    ? "px-3.5 py-1.5 text-xs"
    : "px-5 py-2.5 text-sm";

  return (
    <div className={compact ? "" : "space-y-4"}>
      <div className="flex flex-wrap items-center gap-2">
        {payment.status === "pending" ? (
          <>
            <button
              type="button"
              onClick={() => request("verified")}
              disabled={!!busy}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full bg-maroon-800 font-medium text-cream-50 shadow-soft transition hover:-translate-y-0.5 hover:bg-maroon-700 disabled:translate-y-0 disabled:opacity-50",
                btn,
              )}
            >
              <IconCheck className="h-3.5 w-3.5" />
              {busy === "verified" ? "Verifying…" : `Verify ${peso(payment.amount)}`}
            </button>
            <button
              type="button"
              onClick={() => request("rejected")}
              disabled={!!busy}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border font-medium transition disabled:opacity-50",
                prompting === "rejected"
                  ? "border-cocoa-900 bg-cocoa-900 text-cream-50"
                  : "border-cocoa-700/25 text-cocoa-700 hover:border-cocoa-900 hover:text-cocoa-900",
                btn,
              )}
            >
              <IconClose className="h-3.5 w-3.5" />
              Reject
            </button>
          </>
        ) : null}

        {payment.status === "verified" ? (
          <button
            type="button"
            onClick={() => request("refunded")}
            disabled={!!busy}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border font-medium transition disabled:opacity-50",
              prompting === "refunded"
                ? "border-cocoa-900 bg-cocoa-900 text-cream-50"
                : "border-cocoa-700/25 text-cocoa-700 hover:border-cocoa-900 hover:text-cocoa-900",
              btn,
            )}
          >
            <IconArrowRight className="h-3.5 w-3.5 rotate-180" />
            Mark refunded
          </button>
        ) : null}

        {payment.status === "rejected" || payment.status === "refunded" ? (
          <button
            type="button"
            onClick={() => setStatus("verified")}
            disabled={!!busy}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border border-maroon-800 font-medium text-maroon-800 transition hover:bg-maroon-50 disabled:opacity-50",
              btn,
            )}
          >
            <IconCheck className="h-3.5 w-3.5" />
            {busy === "verified" ? "Verifying…" : "Verify after all"}
          </button>
        ) : null}

        {payment.status !== "pending" ? (
          <button
            type="button"
            onClick={() => setStatus("pending")}
            disabled={!!busy}
            className="text-[0.62rem] uppercase tracking-[0.2em] text-ink-400 transition hover:text-cocoa-900 disabled:opacity-50"
          >
            {busy === "pending" ? "Reopening…" : "Reopen"}
          </button>
        ) : null}

        <AnimatePresence>
          {done ? (
            <motion.span
              initial={{ opacity: 0, x: -4 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              className="inline-flex items-center gap-1 text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-maroon-800"
            >
              <IconCheck className="h-3.5 w-3.5" />
              Saved
            </motion.span>
          ) : null}
        </AnimatePresence>
      </div>

      {/* Reason capture for reject / refund */}
      <AnimatePresence>
        {prompting ? (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="mt-3 rounded-2xl border border-cocoa-700/15 bg-bone-100/60 p-4">
              <label
                htmlFor={`reason-${payment.id}`}
                className="text-[0.62rem] font-semibold uppercase tracking-[0.2em] text-cocoa-700"
              >
                {prompting === "rejected"
                  ? "Why can't this be matched?"
                  : "Why is this being refunded?"}
              </label>
              <p className="mt-1 text-xs text-ink-400">
                {prompting === "rejected"
                  ? "The payer sees this text in their notification, so write it for them."
                  : "Kept on the transaction record for your books."}
              </p>
              <textarea
                id={`reason-${payment.id}`}
                ref={reasonRef}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={2}
                maxLength={2000}
                placeholder={
                  prompting === "rejected"
                    ? "e.g. Reference GC7F2K9Q4M isn't in the GCash statement for that date."
                    : "e.g. Client cancelled ahead of the session — full refund sent."
                }
                className="mt-2 w-full resize-y rounded-xl border border-cocoa-700/15 bg-bone-50 px-3 py-2 text-sm text-ink-900 outline-none transition focus:border-maroon-700/50 focus:ring-2 focus:ring-maroon-700/15"
              />
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!!busy || reason.trim().length < 4}
                  onClick={() => setStatus(prompting, reason)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-cocoa-900 px-4 py-1.5 text-xs font-medium text-cream-50 transition hover:bg-cocoa-800 disabled:opacity-40"
                >
                  <IconSend className="h-3.5 w-3.5" />
                  {busy
                    ? "Saving…"
                    : prompting === "rejected"
                      ? "Reject & notify payer"
                      : "Confirm refund"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPrompting(null);
                    setReason("");
                  }}
                  className="text-[0.62rem] uppercase tracking-[0.2em] text-ink-400 hover:text-cocoa-900"
                >
                  Cancel
                </button>
                {reason.trim().length < 4 ? (
                  <span className="text-[0.62rem] text-ink-400">
                    A short reason is required.
                  </span>
                ) : null}
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Free-standing internal note — detail page only */}
      {variant === "detail" ? (
        <div className="rounded-2xl border border-cocoa-700/10 bg-bone-50 p-4">
          <label
            htmlFor={`note-${payment.id}`}
            className="text-[0.62rem] font-semibold uppercase tracking-[0.2em] text-cocoa-700"
          >
            Internal note
          </label>
          <p className="mt-1 text-xs text-ink-400">
            Only finance and admins see this. Never sent to the customer.
          </p>
          <textarea
            id={`note-${payment.id}`}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            maxLength={2000}
            placeholder="Matched against the Jan 14 GCash statement, line 42."
            className="mt-2 w-full resize-y rounded-xl border border-cocoa-700/15 bg-bone-100/60 px-3 py-2 text-sm text-ink-900 outline-none transition focus:border-maroon-700/50 focus:ring-2 focus:ring-maroon-700/15"
          />
          <div className="mt-2.5 flex items-center gap-3">
            <button
              type="button"
              disabled={busy === "note" || note === (payment.notes ?? "")}
              onClick={() => send({ notes: note }, "note")}
              className="rounded-full border border-cocoa-700/25 px-4 py-1.5 text-xs font-medium text-cocoa-700 transition hover:border-cocoa-900 hover:text-cocoa-900 disabled:opacity-40"
            >
              {busy === "note" ? "Saving…" : "Save note"}
            </button>
            {note !== (payment.notes ?? "") ? (
              <span className="text-[0.62rem] uppercase tracking-[0.18em] text-gold-600">
                Unsaved changes
              </span>
            ) : null}
          </div>
        </div>
      ) : null}

      <AnimatePresence>
        {error ? (
          <motion.p
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            role="alert"
            className="mt-2 text-xs font-medium text-maroon-800"
          >
            {error}
          </motion.p>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
