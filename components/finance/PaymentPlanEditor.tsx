"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import type { Invoice } from "@/lib/db/store";
import { peso, invoiceBalance } from "@/lib/finance";
import { cn } from "@/lib/utils";
import {
  IconPlus,
  IconClose,
  IconCheck,
  IconArrowRight,
} from "@/components/icons/Icon";

type Tranche = { label: string; amount: string; due_at: string };

function addDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Divides without losing a peso — remainder goes on the first tranche. */
function splitEvenly(total: number, n: number): number[] {
  if (n < 1) return [];
  const base = Math.floor(total / n);
  const parts = Array.from({ length: n }, () => base);
  parts[0] = (parts[0] ?? 0) + (total - base * n);
  return parts;
}

function presetLabel(i: number, n: number): string {
  if (n === 1) return "Full payment";
  if (i === 0) return `Downpayment (1 of ${n})`;
  return `Instalment ${i + 1} of ${n}`;
}

/**
 * Re-cut an invoice's payment plan after it has been issued.
 *
 * Terms get renegotiated — a client asks to pay a lump sum in three —
 * and invoices raised before plans existed carry none at all, so they
 * present as a single "due in full" with no instalments to pay off one
 * at a time.
 *
 * The total never moves; this only decides how it's divided. The server
 * refuses a plan that doesn't add up, because a schedule that misses
 * the total is a balance that can never reach zero.
 */
export function PaymentPlanEditor({
  invoice,
  payments,
}: {
  invoice: Invoice;
  payments: Parameters<typeof invoiceBalance>[1];
}) {
  const router = useRouter();
  const balance = invoiceBalance(invoice, payments);

  const [open, setOpen] = React.useState(false);
  const [plan, setPlan] = React.useState<Tranche[]>(() =>
    invoice.installments.map((t) => ({
      label: t.label,
      amount: String(Math.round(t.amount)),
      due_at: t.due_at.slice(0, 10),
    })),
  );
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState(false);

  const scheduled = plan.reduce((s, t) => s + (Number(t.amount) || 0), 0);
  const gap = Math.round((invoice.amount - scheduled) * 100) / 100;
  const balances = gap === 0;
  const valid =
    plan.length > 0 &&
    balances &&
    plan.every(
      (t) =>
        t.label.trim().length > 0 &&
        Number(t.amount) > 0 &&
        /^\d{4}-\d{2}-\d{2}$/.test(t.due_at),
    );

  function patch(i: number, next: Partial<Tranche>) {
    setPlan((prev) => prev.map((t, idx) => (idx === i ? { ...t, ...next } : t)));
  }

  function applySplit(n: number) {
    setPlan(
      splitEvenly(Math.round(invoice.amount), n).map((amount, i) => ({
        label: presetLabel(i, n),
        amount: String(amount),
        due_at: i === 0 ? addDays(0) : addDays(30 * i),
      })),
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/finance/invoices/${invoice.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          installments: plan.map((t) => ({
            label: t.label.trim(),
            amount: Number(t.amount),
            due_at: t.due_at,
          })),
        }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.ok) {
        setError(j?.error ?? "Could not save that plan — try again.");
        setBusy(false);
        return;
      }
      setBusy(false);
      setOpen(false);
      setDone(true);
      router.refresh();
      setTimeout(() => setDone(false), 5000);
    } catch {
      setError("Network error — check your connection.");
      setBusy(false);
    }
  }

  if (invoice.status === "void") return null;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-medium transition",
            open
              ? "border-cocoa-900 bg-cocoa-900 text-cream-50"
              : "border-cocoa-700/25 text-cocoa-700 hover:border-maroon-700 hover:text-maroon-800",
          )}
        >
          {open ? (
            <IconClose className="h-3.5 w-3.5" />
          ) : (
            <IconPlus className="h-3.5 w-3.5" />
          )}
          {open
            ? "Cancel"
            : invoice.installments.length > 1
              ? "Change payment plan"
              : "Split into instalments"}
        </button>

        <AnimatePresence>
          {done ? (
            <motion.span
              initial={{ opacity: 0, x: -4 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              className="inline-flex items-center gap-1.5 rounded-full bg-maroon-50 px-3 py-1 text-xs font-medium text-maroon-800"
            >
              <IconCheck className="h-3.5 w-3.5" />
              Plan updated.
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
            <div className="mt-4 rounded-2xl border border-cocoa-700/15 bg-bone-100/50 p-4">
              <p className="text-[0.58rem] font-semibold uppercase tracking-[0.2em] text-cocoa-600">
                Dividing {peso(invoice.amount)}
              </p>
              <p className="mt-0.5 text-xs text-ink-400">
                The total stays the same — this only sets when each part
                falls due.
                {balance.paid > 0
                  ? ` ${peso(balance.paid)} already received will be applied to the earliest unpaid instalments.`
                  : ""}
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-[0.58rem] font-semibold uppercase tracking-[0.2em] text-ink-400">
                  Quick split
                </span>
                {[1, 2, 3, 4].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => applySplit(n)}
                    className="rounded-full bg-bone-100 px-3 py-1 text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-ink-900 transition hover:bg-bone-200"
                  >
                    {n === 1 ? "Full" : `${n}×`}
                  </button>
                ))}
              </div>

              <div className="mt-4 space-y-2">
                {plan.map((t, i) => (
                  <div
                    key={i}
                    className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_8rem_10rem_2rem] sm:items-center"
                  >
                    <input
                      value={t.label}
                      onChange={(e) => patch(i, { label: e.target.value })}
                      placeholder="e.g. Downpayment"
                      aria-label={`Instalment ${i + 1} label`}
                      maxLength={80}
                      className="w-full rounded-xl border border-cocoa-700/15 bg-bone-50 px-3 py-2 text-sm text-ink-900 outline-none transition focus:border-maroon-700/50 focus:ring-2 focus:ring-maroon-700/15"
                    />
                    <input
                      type="number"
                      min={0}
                      step={1}
                      value={t.amount}
                      onChange={(e) => patch(i, { amount: e.target.value })}
                      aria-label={`Instalment ${i + 1} amount`}
                      className="w-full rounded-xl border border-cocoa-700/15 bg-bone-50 px-3 py-2 text-right text-sm tabular-nums text-ink-900 outline-none transition focus:border-maroon-700/50 focus:ring-2 focus:ring-maroon-700/15"
                    />
                    <input
                      type="date"
                      value={t.due_at}
                      onChange={(e) => patch(i, { due_at: e.target.value })}
                      aria-label={`Instalment ${i + 1} due date`}
                      className="w-full rounded-xl border border-cocoa-700/15 bg-bone-50 px-3 py-2 text-sm text-ink-900 outline-none transition focus:border-maroon-700/50 focus:ring-2 focus:ring-maroon-700/15"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setPlan((prev) => prev.filter((_, idx) => idx !== i))
                      }
                      aria-label={`Remove instalment ${i + 1}`}
                      disabled={plan.length === 1}
                      className="justify-self-end rounded-full p-1.5 text-ink-400 transition hover:bg-bone-200 hover:text-cocoa-900 disabled:opacity-30"
                    >
                      <IconClose className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={() =>
                    setPlan((prev) => [
                      ...prev,
                      {
                        label: presetLabel(prev.length, prev.length + 1),
                        amount: String(Math.max(0, Math.round(gap))),
                        due_at: addDays(30 * prev.length),
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1.5 text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-maroon-800 transition hover:gap-2"
                >
                  <IconPlus className="h-3 w-3" />
                  Add instalment
                </button>
              </div>

              <div
                className={cn(
                  "mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs",
                  balances
                    ? "bg-maroon-50/60 text-maroon-800"
                    : "bg-gold-500/15 text-cocoa-900",
                )}
              >
                <span>
                  {plan.length} instalment{plan.length === 1 ? "" : "s"} totalling{" "}
                  <strong className="tabular-nums">{peso(scheduled)}</strong>
                </span>
                <span className="tabular-nums">
                  {balances
                    ? "Matches the invoice total"
                    : gap > 0
                      ? `${peso(gap)} still unscheduled`
                      : `${peso(Math.abs(gap))} over the invoice total`}
                </span>
              </div>

              {error ? (
                <p role="alert" className="mt-3 text-xs font-medium text-maroon-800">
                  {error}
                </p>
              ) : null}

              <div className="mt-4 flex justify-end border-t border-cocoa-700/10 pt-3">
                <button
                  type="submit"
                  disabled={!valid || busy}
                  className="inline-flex items-center gap-1.5 rounded-full bg-maroon-800 px-5 py-2 text-xs font-medium text-cream-50 shadow-soft transition hover:-translate-y-0.5 hover:bg-maroon-700 disabled:translate-y-0 disabled:opacity-40"
                >
                  {busy ? "Saving…" : "Save payment plan"}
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
