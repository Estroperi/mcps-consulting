"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { peso } from "@/lib/finance";
import {
  IconPlus,
  IconClose,
  IconCheck,
  IconArrowRight,
} from "@/components/icons/Icon";

type Line = { description: string; quantity: string; unit_amount: string };

const blankLine = (): Line => ({ description: "", quantity: "1", unit_amount: "" });

/** Default terms: net 30 from today. */
function defaultDue(): string {
  const d = new Date();
  d.setDate(d.getDate() + 30);
  return d.toISOString().slice(0, 10);
}

/**
 * Data-entry form for raising an invoice against an active engagement.
 *
 * Line items are entered by hand — consulting work isn't a catalog
 * price, so there's nothing to look up. The running total is computed
 * live from the same arithmetic the server uses, so what the accountant
 * sees before submitting is what gets stored.
 */
export function InvoiceEncoder({
  leadId,
  leadTitle,
  customerName,
}: {
  leadId: string;
  leadTitle: string;
  customerName: string;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [lines, setLines] = React.useState<Line[]>([blankLine()]);
  const [dueAt, setDueAt] = React.useState(defaultDue());
  const [notes, setNotes] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [created, setCreated] = React.useState<string | null>(null);

  const total = lines.reduce((sum, l) => {
    const q = Number(l.quantity) || 0;
    const u = Number(l.unit_amount) || 0;
    return sum + q * u;
  }, 0);

  const valid =
    lines.length > 0 &&
    lines.every(
      (l) =>
        l.description.trim().length > 0 &&
        Number(l.quantity) > 0 &&
        Number(l.unit_amount) >= 0 &&
        l.unit_amount !== "",
    ) &&
    /^\d{4}-\d{2}-\d{2}$/.test(dueAt);

  function patchLine(i: number, patch: Partial<Line>) {
    setLines((prev) => prev.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  }

  function reset() {
    setLines([blankLine()]);
    setDueAt(defaultDue());
    setNotes("");
    setError(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/finance/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lead_id: leadId,
          due_at: dueAt,
          notes: notes || undefined,
          items: lines.map((l) => ({
            description: l.description.trim(),
            quantity: Number(l.quantity),
            unit_amount: Number(l.unit_amount),
          })),
        }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.ok) {
        setError(j?.error ?? "Could not raise the invoice — try again.");
        setBusy(false);
        return;
      }
      setCreated(j.invoice.number as string);
      setBusy(false);
      setOpen(false);
      reset();
      router.refresh();
      setTimeout(() => setCreated(null), 5000);
    } catch {
      setError("Network error — check your connection.");
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium shadow-soft transition",
            open
              ? "bg-cocoa-900 text-cream-50"
              : "bg-maroon-800 text-cream-50 hover:-translate-y-0.5 hover:bg-maroon-700",
          )}
        >
          {open ? (
            <IconClose className="h-3.5 w-3.5" />
          ) : (
            <IconPlus className="h-3.5 w-3.5" />
          )}
          {open ? "Cancel" : "Encode new invoice"}
        </button>

        <AnimatePresence>
          {created ? (
            <motion.span
              initial={{ opacity: 0, x: -4 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              className="inline-flex items-center gap-1.5 rounded-full bg-maroon-50 px-3 py-1 text-xs font-medium text-maroon-800"
            >
              <IconCheck className="h-3.5 w-3.5" />
              {created} raised as a draft
            </motion.span>
          ) : null}
        </AnimatePresence>
      </div>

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
            <div className="mt-4 rounded-3xl border border-cocoa-700/15 bg-bone-100/50 p-5 md:p-6">
              <p className="text-[0.6rem] font-semibold uppercase tracking-[0.22em] text-cocoa-600">
                Billing {customerName}
              </p>
              <h3 className="mt-0.5 font-display text-lg text-ink-900">
                {leadTitle}
              </h3>

              {/* Line items */}
              <div className="mt-5 space-y-3">
                <div className="hidden gap-3 px-1 sm:grid sm:grid-cols-[minmax(0,1fr)_5rem_8rem_7rem_2rem]">
                  <Head>Description</Head>
                  <Head className="text-right">Qty</Head>
                  <Head className="text-right">Unit (₱)</Head>
                  <Head className="text-right">Line total</Head>
                  <span />
                </div>

                {lines.map((l, i) => {
                  const lineTotal =
                    (Number(l.quantity) || 0) * (Number(l.unit_amount) || 0);
                  return (
                    <div
                      key={i}
                      className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_5rem_8rem_7rem_2rem] sm:items-center"
                    >
                      <input
                        value={l.description}
                        onChange={(e) =>
                          patchLine(i, { description: e.target.value })
                        }
                        placeholder="e.g. Cohort 2 facilitation — 6 sessions"
                        aria-label={`Line ${i + 1} description`}
                        maxLength={200}
                        className="w-full rounded-xl border border-cocoa-700/15 bg-bone-50 px-3 py-2 text-sm text-ink-900 outline-none transition focus:border-maroon-700/50 focus:ring-2 focus:ring-maroon-700/15"
                      />
                      <input
                        type="number"
                        min={1}
                        step={1}
                        value={l.quantity}
                        onChange={(e) => patchLine(i, { quantity: e.target.value })}
                        aria-label={`Line ${i + 1} quantity`}
                        className="w-full rounded-xl border border-cocoa-700/15 bg-bone-50 px-3 py-2 text-right text-sm tabular-nums text-ink-900 outline-none transition focus:border-maroon-700/50 focus:ring-2 focus:ring-maroon-700/15"
                      />
                      <input
                        type="number"
                        min={0}
                        step={1}
                        value={l.unit_amount}
                        onChange={(e) =>
                          patchLine(i, { unit_amount: e.target.value })
                        }
                        placeholder="0"
                        aria-label={`Line ${i + 1} unit amount`}
                        className="w-full rounded-xl border border-cocoa-700/15 bg-bone-50 px-3 py-2 text-right text-sm tabular-nums text-ink-900 outline-none transition focus:border-maroon-700/50 focus:ring-2 focus:ring-maroon-700/15"
                      />
                      <span className="text-right text-sm tabular-nums text-ink-900">
                        {peso(lineTotal)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setLines((prev) =>
                            prev.length === 1
                              ? [blankLine()]
                              : prev.filter((_, idx) => idx !== i),
                          )
                        }
                        aria-label={`Remove line ${i + 1}`}
                        className="justify-self-end rounded-full p-1.5 text-ink-400 transition hover:bg-bone-200 hover:text-cocoa-900"
                      >
                        <IconClose className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}

                <button
                  type="button"
                  onClick={() => setLines((prev) => [...prev, blankLine()])}
                  className="inline-flex items-center gap-1.5 text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-maroon-800 transition hover:gap-2"
                >
                  <IconPlus className="h-3 w-3" />
                  Add line item
                </button>
              </div>

              {/* Terms + total */}
              <div className="mt-6 grid gap-4 border-t border-cocoa-700/10 pt-5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor={`due-${leadId}`}
                    className="mb-1 block text-[0.58rem] font-semibold uppercase tracking-[0.2em] text-ink-400"
                  >
                    Due date
                  </label>
                  <input
                    id={`due-${leadId}`}
                    type="date"
                    value={dueAt}
                    onChange={(e) => setDueAt(e.target.value)}
                    className="w-full rounded-xl border border-cocoa-700/15 bg-bone-50 px-3 py-2 text-sm text-ink-900 outline-none transition focus:border-maroon-700/50 focus:ring-2 focus:ring-maroon-700/15"
                  />
                  <p className="mt-1 text-[0.62rem] text-ink-400">
                    Defaults to net 30.
                  </p>
                </div>

                <div className="rounded-2xl border border-maroon-700/20 bg-maroon-50/50 p-4 text-right">
                  <p className="text-[0.58rem] font-semibold uppercase tracking-[0.2em] text-ink-400">
                    Invoice total
                  </p>
                  <p className="font-display text-3xl tabular-nums text-ink-900">
                    {peso(total)}
                  </p>
                  <p className="text-[0.62rem] text-ink-400">
                    {lines.length} line item{lines.length === 1 ? "" : "s"}
                  </p>
                </div>
              </div>

              <div className="mt-4">
                <label
                  htmlFor={`notes-${leadId}`}
                  className="mb-1 block text-[0.58rem] font-semibold uppercase tracking-[0.2em] text-ink-400"
                >
                  Notes / terms (optional)
                </label>
                <textarea
                  id={`notes-${leadId}`}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  maxLength={2000}
                  placeholder="e.g. Net 30. PO reference MAR-2026-114."
                  className="w-full resize-y rounded-xl border border-cocoa-700/15 bg-bone-50 px-3 py-2 text-sm text-ink-900 outline-none transition focus:border-maroon-700/50 focus:ring-2 focus:ring-maroon-700/15"
                />
              </div>

              {error ? (
                <p role="alert" className="mt-3 text-xs font-medium text-maroon-800">
                  {error}
                </p>
              ) : null}

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-cocoa-700/10 pt-4">
                <p className="text-[0.62rem] text-ink-400">
                  Saved as a <strong className="text-ink-900">draft</strong> and
                  written to the activity log. Mark it sent when it goes out.
                </p>
                <button
                  type="submit"
                  disabled={!valid || busy}
                  className="inline-flex items-center gap-1.5 rounded-full bg-maroon-800 px-5 py-2 text-xs font-medium text-cream-50 shadow-soft transition hover:-translate-y-0.5 hover:bg-maroon-700 disabled:translate-y-0 disabled:opacity-40"
                >
                  {busy ? "Raising…" : `Raise invoice for ${peso(total)}`}
                  <IconArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </motion.form>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function Head({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "text-[0.55rem] font-semibold uppercase tracking-[0.18em] text-ink-400",
        className,
      )}
    >
      {children}
    </span>
  );
}
