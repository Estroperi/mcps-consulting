"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { peso } from "@/lib/finance";
import { billing } from "@/lib/site";
import {
  IconPlus,
  IconClose,
  IconCheck,
  IconArrowRight,
} from "@/components/icons/Icon";

type Line = {
  description: string;
  quantity: string;
  unit_amount: string;
  /** "hour" bills time at a rate; "item" bills a fixed deliverable. */
  unit: "item" | "hour";
};
type Tranche = { label: string; amount: string; due_at: string };

const blankLine = (): Line => ({
  description: "",
  quantity: "1",
  unit_amount: "",
  unit: "item",
});

/** Default terms: net 30 from today. */
function defaultDue(): string {
  const d = new Date();
  d.setDate(d.getDate() + 30);
  return d.toISOString().slice(0, 10);
}

function addDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Split a total into `n` tranches without losing a peso.
 *
 * Divides evenly, then pushes the rounding remainder onto the first
 * tranche — ₱100,000 over 3 becomes 33,334 / 33,333 / 33,333, never
 * three amounts that quietly fail to add up to the invoice.
 */
function splitEvenly(total: number, n: number): number[] {
  if (n < 1) return [];
  const base = Math.floor(total / n);
  const parts = Array.from({ length: n }, () => base);
  parts[0] = (parts[0] ?? 0) + (total - base * n);
  return parts;
}

/**
 * Default label for tranche `i` of `n`.
 *
 * Numbered, because "Instalment 2 of 3" is what gets asked about when
 * a client rings up — a bare "Second instalment" doesn't say how many
 * are left. The first one keeps the name it's actually called by.
 * All of them stay editable; this is only the starting point.
 */
function presetLabel(i: number, n: number): string {
  if (n === 1) return "Full payment";
  if (i === 0) return `Downpayment (1 of ${n})`;
  return `Instalment ${i + 1} of ${n}`;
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
  const [staggered, setStaggered] = React.useState(false);
  const [plan, setPlan] = React.useState<Tranche[]>([]);
  // Typed explicitly: `billing.vatRegistered` is a literal in the const
  // config, which would otherwise narrow this state to `true`.
  const [vat, setVat] = React.useState<boolean>(billing.vatRegistered);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [created, setCreated] = React.useState<string | null>(null);

  const subtotal = lines.reduce((sum, l) => {
    const q = Number(l.quantity) || 0;
    const u = Number(l.unit_amount) || 0;
    return sum + q * u;
  }, 0);
  const vatRate = vat && billing.vatRegistered ? billing.vatRate : 0;
  // Mirrors the server's arithmetic exactly, so what the accountant
  // sees before submitting is what gets stored.
  const total = Math.round(subtotal * (1 + vatRate));
  const vatAmount = total - subtotal;

  const scheduled = plan.reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
  const planGap = Math.round((total - scheduled) * 100) / 100;
  const planBalances = !staggered || (plan.length > 0 && planGap === 0);

  const linesValid =
    lines.length > 0 &&
    lines.every(
      (l) =>
        l.description.trim().length > 0 &&
        Number(l.quantity) > 0 &&
        Number(l.unit_amount) >= 0 &&
        l.unit_amount !== "",
    ) &&
    /^\d{4}-\d{2}-\d{2}$/.test(dueAt);

  const planValid =
    !staggered ||
    (plan.length > 0 &&
      plan.every(
        (t) =>
          t.label.trim().length > 0 &&
          Number(t.amount) > 0 &&
          /^\d{4}-\d{2}-\d{2}$/.test(t.due_at),
      ) &&
      planGap === 0);

  const valid = linesValid && planValid;

  function patchLine(i: number, patch: Partial<Line>) {
    setLines((prev) => prev.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  }

  function patchTranche(i: number, patch: Partial<Tranche>) {
    setPlan((prev) => prev.map((t, idx) => (idx === i ? { ...t, ...patch } : t)));
  }

  /** Rebuild the whole plan as an even n-way split of the current total. */
  function applySplit(n: number) {
    const parts = splitEvenly(Math.round(total), n);
    setPlan(
      parts.map((amount, i) => ({
        label: presetLabel(i, n),
        amount: String(amount),
        // Roughly monthly, with the first tranche due on signing.
        due_at: i === 0 ? addDays(0) : addDays(30 * i),
      })),
    );
    setStaggered(true);
  }

  function reset() {
    setLines([blankLine()]);
    setDueAt(defaultDue());
    setNotes("");
    setStaggered(false);
    setPlan([]);
    setVat(billing.vatRegistered);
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
          vat,
          items: lines.map((l) => ({
            description: l.description.trim(),
            quantity: Number(l.quantity),
            unit_amount: Number(l.unit_amount),
            unit: l.unit,
          })),
          installments: staggered
            ? plan.map((t) => ({
                label: t.label.trim(),
                amount: Number(t.amount),
                due_at: t.due_at,
              }))
            : undefined,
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
                <div className="hidden gap-3 px-1 sm:grid sm:grid-cols-[minmax(0,1fr)_6rem_5rem_8rem_7rem_2rem]">
                  <Head>Description</Head>
                  <Head>Billed as</Head>
                  <Head className="text-right">Qty</Head>
                  <Head className="text-right">Rate (₱)</Head>
                  <Head className="text-right">Line total</Head>
                  <span />
                </div>

                {lines.map((l, i) => {
                  const lineTotal =
                    (Number(l.quantity) || 0) * (Number(l.unit_amount) || 0);
                  const hourly = l.unit === "hour";
                  return (
                    <div
                      key={i}
                      className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_6rem_5rem_8rem_7rem_2rem] sm:items-center"
                    >
                      <input
                        value={l.description}
                        onChange={(e) =>
                          patchLine(i, { description: e.target.value })
                        }
                        placeholder={
                          hourly
                            ? "e.g. HR strategy advisory — Senior Consultant"
                            : "e.g. Cohort 2 facilitation — 6 sessions"
                        }
                        aria-label={`Line ${i + 1} description`}
                        maxLength={200}
                        className="w-full rounded-xl border border-cocoa-700/15 bg-bone-50 px-3 py-2 text-sm text-ink-900 outline-none transition focus:border-maroon-700/50 focus:ring-2 focus:ring-maroon-700/15"
                      />
                      {/* Fixed-price vs time & materials, per line — an
                          engagement often has both on one invoice. */}
                      <button
                        type="button"
                        onClick={() =>
                          patchLine(i, { unit: hourly ? "item" : "hour" })
                        }
                        aria-label={`Line ${i + 1} billed as ${hourly ? "hours" : "items"}`}
                        className={cn(
                          "rounded-xl border px-2 py-2 text-[0.68rem] font-semibold uppercase tracking-[0.12em] transition",
                          hourly
                            ? "border-cocoa-700 bg-cocoa-700 text-cream-50"
                            : "border-cocoa-700/15 bg-bone-50 text-ink-400 hover:border-maroon-700/40",
                        )}
                      >
                        {hourly ? "Hours" : "Items"}
                      </button>
                      <input
                        type="number"
                        min={hourly ? 0.25 : 1}
                        step={hourly ? 0.25 : 1}
                        value={l.quantity}
                        onChange={(e) => patchLine(i, { quantity: e.target.value })}
                        aria-label={`Line ${i + 1} ${hourly ? "hours" : "quantity"}`}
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
                        aria-label={`Line ${i + 1} ${hourly ? "hourly rate" : "unit amount"}`}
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

                <div className="rounded-2xl border border-maroon-700/20 bg-maroon-50/50 p-4">
                  <dl className="space-y-1 text-right text-xs">
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className="text-ink-400">Subtotal</dt>
                      <dd className="tabular-nums text-ink-900">
                        {peso(subtotal)}
                      </dd>
                    </div>
                    {billing.vatRegistered ? (
                      <div className="flex items-baseline justify-between gap-3">
                        <dt className="text-ink-400">
                          <label className="inline-flex cursor-pointer items-center gap-1.5">
                            <input
                              type="checkbox"
                              checked={vat}
                              onChange={(e) => setVat(e.target.checked)}
                              className="h-3 w-3 accent-maroon-800"
                            />
                            {Math.round(billing.vatRate * 100)}% VAT
                          </label>
                        </dt>
                        <dd className="tabular-nums text-ink-900">
                          {vat ? peso(vatAmount) : "—"}
                        </dd>
                      </div>
                    ) : null}
                  </dl>
                  <div className="mt-2 border-t border-maroon-700/20 pt-2 text-right">
                    <p className="text-[0.58rem] font-semibold uppercase tracking-[0.2em] text-ink-400">
                      Total amount due
                    </p>
                    <p className="font-display text-3xl tabular-nums text-ink-900">
                      {peso(total)}
                    </p>
                    <p className="text-[0.62rem] text-ink-400">
                      {lines.length} line item{lines.length === 1 ? "" : "s"}
                      {vat ? " · VAT inclusive" : ""}
                    </p>
                  </div>
                </div>
              </div>

              {/* ─── Payment plan ──────────────────────────────────── */}
              <div className="mt-6 rounded-2xl border border-cocoa-700/10 bg-bone-50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[0.58rem] font-semibold uppercase tracking-[0.2em] text-ink-400">
                      Payment plan
                    </p>
                    <p className="mt-0.5 text-xs text-ink-400">
                      {staggered
                        ? "The client pays this off in tranches. Each one carries its own due date and balance."
                        : "Due in full on the due date above."}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (staggered) {
                        setStaggered(false);
                        setPlan([]);
                      } else {
                        applySplit(2);
                      }
                    }}
                    className={cn(
                      "rounded-full px-3.5 py-1.5 text-[0.62rem] font-semibold uppercase tracking-[0.14em] transition",
                      staggered
                        ? "border border-cocoa-700/25 text-cocoa-700 hover:border-cocoa-900 hover:text-cocoa-900"
                        : "bg-cocoa-700 text-cream-50 hover:bg-cocoa-600",
                    )}
                  >
                    {staggered ? "Due in full instead" : "Split into instalments"}
                  </button>
                </div>

                {staggered ? (
                  <>
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <span className="text-[0.58rem] font-semibold uppercase tracking-[0.2em] text-ink-400">
                        Quick split
                      </span>
                      {[2, 3, 4].map((n) => (
                        <button
                          key={n}
                          type="button"
                          disabled={total <= 0}
                          onClick={() => applySplit(n)}
                          className="rounded-full bg-bone-100 px-3 py-1 text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-ink-900 transition hover:bg-bone-200 disabled:opacity-40"
                        >
                          {n}×
                        </button>
                      ))}
                      {total <= 0 ? (
                        <span className="text-[0.62rem] text-ink-400">
                          Enter the line items first.
                        </span>
                      ) : null}
                    </div>

                    <div className="mt-4 space-y-2">
                      <div className="hidden gap-3 px-1 sm:grid sm:grid-cols-[minmax(0,1fr)_8rem_10rem_2rem]">
                        <Head>Instalment</Head>
                        <Head className="text-right">Amount (₱)</Head>
                        <Head>Due</Head>
                        <span />
                      </div>

                      {plan.map((t, i) => (
                        <div
                          key={i}
                          className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_8rem_10rem_2rem] sm:items-center"
                        >
                          <input
                            value={t.label}
                            onChange={(e) =>
                              patchTranche(i, { label: e.target.value })
                            }
                            placeholder="e.g. Downpayment"
                            aria-label={`Instalment ${i + 1} label`}
                            maxLength={80}
                            className="w-full rounded-xl border border-cocoa-700/15 bg-cream-50 px-3 py-2 text-sm text-ink-900 outline-none transition focus:border-maroon-700/50 focus:ring-2 focus:ring-maroon-700/15"
                          />
                          <input
                            type="number"
                            min={0}
                            step={1}
                            value={t.amount}
                            onChange={(e) =>
                              patchTranche(i, { amount: e.target.value })
                            }
                            aria-label={`Instalment ${i + 1} amount`}
                            className="w-full rounded-xl border border-cocoa-700/15 bg-cream-50 px-3 py-2 text-right text-sm tabular-nums text-ink-900 outline-none transition focus:border-maroon-700/50 focus:ring-2 focus:ring-maroon-700/15"
                          />
                          <input
                            type="date"
                            value={t.due_at}
                            onChange={(e) =>
                              patchTranche(i, { due_at: e.target.value })
                            }
                            aria-label={`Instalment ${i + 1} due date`}
                            className="w-full rounded-xl border border-cocoa-700/15 bg-cream-50 px-3 py-2 text-sm text-ink-900 outline-none transition focus:border-maroon-700/50 focus:ring-2 focus:ring-maroon-700/15"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setPlan((prev) =>
                                prev.filter((_, idx) => idx !== i),
                              )
                            }
                            aria-label={`Remove instalment ${i + 1}`}
                            className="justify-self-end rounded-full p-1.5 text-ink-400 transition hover:bg-bone-200 hover:text-cocoa-900"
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
                              amount: String(Math.max(0, Math.round(planGap))),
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

                    {/* Reconciliation line — the plan must equal the invoice. */}
                    <div
                      className={cn(
                        "mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs",
                        planBalances
                          ? "bg-maroon-50/60 text-maroon-800"
                          : "bg-gold-500/15 text-cocoa-900",
                      )}
                    >
                      <span>
                        {plan.length} instalment{plan.length === 1 ? "" : "s"}{" "}
                        totalling{" "}
                        <strong className="tabular-nums">{peso(scheduled)}</strong>
                      </span>
                      <span className="tabular-nums">
                        {planBalances
                          ? "Matches the invoice total"
                          : planGap > 0
                            ? `${peso(planGap)} still unscheduled`
                            : `${peso(Math.abs(planGap))} over the invoice total`}
                      </span>
                    </div>
                  </>
                ) : null}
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
