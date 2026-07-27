"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import type { Payment } from "@/lib/db/store";
import { peso } from "@/lib/finance";
import { IconCheck, IconArrowRight, IconSend } from "@/components/icons/Icon";

/**
 * What finance can still do to a payment.
 *
 * Checkout auto-verifies, so there is no approve/reject here. Only two
 * actions remain, and both are logged:
 *
 *   refund — an accounting reversal, gated on a written reason because
 *            that reason is what the payer receives
 *   note   — annotate the record without changing the money
 */
export function TransactionActions({
  payment,
  variant = "row",
}: {
  payment: Payment;
  variant?: "row" | "detail";
}) {
  const router = useRouter();
  const [busy, setBusy] = React.useState<"refund" | "note" | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [saved, setSaved] = React.useState<string | null>(null);
  const [prompting, setPrompting] = React.useState(false);
  const [reason, setReason] = React.useState("");
  const [note, setNote] = React.useState(payment.notes ?? "");

  const reasonRef = React.useRef<HTMLTextAreaElement>(null);
  React.useEffect(() => {
    if (prompting) reasonRef.current?.focus();
  }, [prompting]);

  async function send(
    body: Record<string, unknown>,
    key: "refund" | "note",
    successLabel: string,
  ) {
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
        return;
      }
      setSaved(successLabel);
      setPrompting(false);
      setReason("");
      setBusy(null);
      router.refresh();
      setTimeout(() => setSaved(null), 2600);
    } catch {
      setError("Network error — check your connection.");
      setBusy(null);
    }
  }

  const alreadyRefunded = payment.status === "refunded";
  const btn = variant === "row" ? "px-3.5 py-1.5 text-xs" : "px-5 py-2.5 text-sm";

  return (
    <div className={variant === "row" ? "" : "space-y-4"}>
      <div className="flex flex-wrap items-center gap-3">
        {alreadyRefunded ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-bone-100 px-3.5 py-1.5 text-xs text-cocoa-700">
            <IconArrowRight className="h-3.5 w-3.5 rotate-180" />
            Refunded {peso(payment.amount)} — no further action
          </span>
        ) : (
          <button
            type="button"
            onClick={() => {
              setError(null);
              setPrompting((v) => !v);
            }}
            disabled={!!busy}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border font-medium transition disabled:opacity-50",
              prompting
                ? "border-cocoa-900 bg-cocoa-900 text-cream-50"
                : "border-cocoa-700/25 text-cocoa-700 hover:border-cocoa-900 hover:text-cocoa-900",
              btn,
            )}
          >
            <IconArrowRight className="h-3.5 w-3.5 rotate-180" />
            Refund {peso(payment.amount)}
          </button>
        )}

        <AnimatePresence>
          {saved ? (
            <motion.span
              initial={{ opacity: 0, x: -4 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              className="inline-flex items-center gap-1 text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-maroon-800"
            >
              <IconCheck className="h-3.5 w-3.5" />
              {saved}
            </motion.span>
          ) : null}
        </AnimatePresence>
      </div>

      {/* Reason capture for a refund */}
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
                Why is this being refunded?
              </label>
              <p className="mt-1 text-xs text-ink-400">
                Recorded on the transaction and written into the activity log
                against your name.
              </p>
              <textarea
                id={`reason-${payment.id}`}
                ref={reasonRef}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={2}
                maxLength={2000}
                placeholder="e.g. Client cancelled ahead of the session — full refund sent via GCash."
                className="mt-2 w-full resize-y rounded-xl border border-cocoa-700/15 bg-bone-50 px-3 py-2 text-sm text-ink-900 outline-none transition focus:border-maroon-700/50 focus:ring-2 focus:ring-maroon-700/15"
              />
              <div className="mt-2.5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={!!busy || reason.trim().length < 4}
                  onClick={() =>
                    send({ action: "refund", reason }, "refund", "Refund recorded")
                  }
                  className="inline-flex items-center gap-1.5 rounded-full bg-cocoa-900 px-4 py-1.5 text-xs font-medium text-cream-50 transition hover:bg-cocoa-800 disabled:opacity-40"
                >
                  <IconSend className="h-3.5 w-3.5" />
                  {busy === "refund" ? "Recording…" : "Confirm refund"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPrompting(false);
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

      {/* Internal note — detail page only */}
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
              onClick={() => send({ action: "note", notes: note }, "note", "Note saved")}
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
