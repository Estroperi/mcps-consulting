"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import type { Payment } from "@/lib/db/store";
import { IconCheck } from "@/components/icons/Icon";

/**
 * The only write the Finance console performs on a payment.
 *
 * Status is set once, at checkout, and never changes — no approve,
 * reject, or refund. Corrections live in this note and in the audit log
 * rather than being applied by rewriting the ledger.
 */
export function TransactionNote({ payment }: { payment: Payment }) {
  const router = useRouter();
  const [note, setNote] = React.useState(payment.notes ?? "");
  const [busy, setBusy] = React.useState(false);
  const [saved, setSaved] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const dirty = note !== (payment.notes ?? "");

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/finance/payments/${payment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "note", notes: note }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.ok) {
        setError(j?.error ?? "Could not save — try again.");
        setBusy(false);
        return;
      }
      setSaved(true);
      setBusy(false);
      router.refresh();
      setTimeout(() => setSaved(false), 2600);
    } catch {
      setError("Network error — check your connection.");
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-cocoa-700/10 bg-bone-50 p-4">
      <label
        htmlFor={`note-${payment.id}`}
        className="text-[0.62rem] font-semibold uppercase tracking-[0.2em] text-cocoa-700"
      >
        Internal note
      </label>
      <p className="mt-1 text-xs text-ink-400">
        Only finance and admins see this — never the customer. Saving is
        recorded in the activity log against your name.
      </p>

      <textarea
        id={`note-${payment.id}`}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        rows={3}
        maxLength={2000}
        placeholder="Matched against the Jul 14 GCash statement, line 42."
        className="mt-2 w-full resize-y rounded-xl border border-cocoa-700/15 bg-bone-100/60 px-3 py-2 text-sm text-ink-900 outline-none transition focus:border-maroon-700/50 focus:ring-2 focus:ring-maroon-700/15"
      />

      <div className="mt-2.5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={busy || !dirty}
          onClick={save}
          className="rounded-full border border-cocoa-700/25 px-4 py-1.5 text-xs font-medium text-cocoa-700 transition hover:border-cocoa-900 hover:text-cocoa-900 disabled:opacity-40"
        >
          {busy ? "Saving…" : "Save note"}
        </button>

        {dirty ? (
          <span className="text-[0.62rem] uppercase tracking-[0.18em] text-gold-600">
            Unsaved changes
          </span>
        ) : null}

        <AnimatePresence>
          {saved ? (
            <motion.span
              initial={{ opacity: 0, x: -4 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              className="inline-flex items-center gap-1 text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-maroon-800"
            >
              <IconCheck className="h-3.5 w-3.5" />
              Note saved
            </motion.span>
          ) : null}
        </AnimatePresence>
      </div>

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
