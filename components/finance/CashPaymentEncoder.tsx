"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import type { Invoice, Payment } from "@/lib/db/store";
import {
  peso,
  invoiceBalance,
  installmentSequence,
  formatDateShort,
} from "@/lib/finance";
import {
  IconPlus,
  IconClose,
  IconCheck,
  IconArrowRight,
} from "@/components/icons/Icon";

/**
 * Manual encoding for money the gateway never saw.
 *
 * Cash at the session, a bank transfer on the statement — the client
 * has paid, but nothing landed in the database on its own. This is
 * where the accountant types it in, and it posts to the same ledger the
 * online rail writes to: one receipt series, one balance, no side list
 * in a spreadsheet.
 *
 * Takes every unsettled invoice on the engagement rather than one, so
 * it can sit at the top of the billing panel where it's the first thing
 * you see. Buried inside an expanded invoice row it was, in practice,
 * invisible: you had to know it existed to go looking for it.
 *
 * The amount defaults to the selected tranche's outstanding balance
 * because that's the number being handed over nine times in ten, and
 * the server refuses anything above the invoice balance regardless.
 */
export function CashPaymentEncoder({
  invoices,
  ledger,
}: {
  /** Every invoice on the engagement; settled ones are filtered out here. */
  invoices: Invoice[];
  /** Payments already applied, keyed by invoice id. */
  ledger: Record<string, Payment[]>;
}) {
  const router = useRouter();

  // Only invoices that are actually collectable — a draft hasn't been
  // sent, a void one is cancelled, a settled one owes nothing.
  const open_invoices = invoices.filter((inv) => {
    if (inv.status === "draft" || inv.status === "void") return false;
    return !invoiceBalance(inv, ledger[inv.id] ?? []).settled;
  });

  const [open, setOpen] = React.useState(false);
  const [invoiceId, setInvoiceId] = React.useState(
    () => open_invoices[0]?.id ?? "",
  );
  const invoice =
    open_invoices.find((i) => i.id === invoiceId) ?? open_invoices[0];
  const balance = invoice
    ? invoiceBalance(invoice, ledger[invoice.id] ?? [])
    : null;

  const [trancheId, setTrancheId] = React.useState("");
  const [amount, setAmount] = React.useState("");
  const [method, setMethod] = React.useState<"cash" | "bank_transfer">("cash");
  const [reference, setReference] = React.useState("");
  const [receivedOn, setReceivedOn] = React.useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [notes, setNotes] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState<string | null>(null);

  // Default the tranche and amount to whatever's next owing on the
  // selected invoice, and re-default when the selection changes.
  React.useEffect(() => {
    if (!balance) return;
    const next = balance.next ?? balance.schedule[0];
    setTrancheId(next?.id ?? "");
    setAmount(String(Math.round(next?.balance ?? balance.balance)));
    // Keyed on the invoice, not the whole balance object, so typing in
    // the amount field doesn't get reset on every render.
  }, [invoice?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const selected = balance?.schedule.find((t) => t.id === trancheId);
  const value = Number(amount) || 0;
  const valid =
    Boolean(invoice) &&
    balance !== null &&
    value > 0 &&
    value <= balance.balance &&
    (method === "cash" || reference.trim().length >= 3);

  function selectTranche(id: string) {
    setTrancheId(id);
    const t = balance?.schedule.find((x) => x.id === id);
    if (t) setAmount(String(Math.round(t.balance)));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid || !invoice) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/finance/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoice_id: invoice.id,
          installment_id: trancheId || undefined,
          amount: value,
          method,
          // Cash gets its OR number from the system.
          ...(method === "bank_transfer" ? { reference: reference.trim() } : {}),
          received_on: receivedOn,
          notes: notes.trim() || undefined,
        }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.ok) {
        setError(j?.error ?? "Could not record that payment — try again.");
        setBusy(false);
        return;
      }
      const ref = j.payment?.reference as string | undefined;
      const orText = method === "cash" && ref ? `${ref} issued. ` : "";
      setDone(
        j.settled
          ? `${orText}${invoice.number} settled in full.`
          : `${orText}Recorded. Balance now ${peso(j.balance)}.`,
      );
      setBusy(false);
      setOpen(false);
      setReference("");
      setNotes("");
      router.refresh();
      setTimeout(() => setDone(null), 6000);
    } catch {
      setError("Network error — check your connection.");
      setBusy(false);
    }
  }

  if (!invoice || !balance) {
    return (
      <p className="inline-flex items-center gap-1.5 rounded-full bg-maroon-50 px-3 py-1.5 text-[0.72rem] font-semibold uppercase tracking-[0.08em] text-maroon-800">
        <IconCheck className="h-3.5 w-3.5" />
        Nothing outstanding to record
      </p>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium transition",
            open
              ? "bg-cocoa-900 text-cream-50"
              : "bg-gold-500 text-cocoa-900 shadow-soft hover:-translate-y-0.5 hover:bg-gold-400",
          )}
        >
          {open ? (
            <IconClose className="h-3.5 w-3.5" />
          ) : (
            <IconPlus className="h-3.5 w-3.5" />
          )}
          {open ? "Cancel" : "Record a cash or bank payment"}
        </button>

        {!open ? (
          <span className="text-[0.72rem] uppercase tracking-[0.08em] text-ink-400">
            {peso(balance.balance)} outstanding
            {open_invoices.length > 1
              ? ` across ${open_invoices.length} invoices`
              : ""}
          </span>
        ) : null}

        <AnimatePresence>
          {done ? (
            <motion.span
              initial={{ opacity: 0, x: -4 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              className="inline-flex items-center gap-1.5 rounded-full bg-maroon-50 px-3 py-1 text-xs font-medium text-maroon-800"
            >
              <IconCheck className="h-3.5 w-3.5" />
              {done}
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
            <div className="mt-4 rounded-2xl border border-gold-500/40 bg-gold-500/[0.06] p-4">
              <p className="text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-cocoa-600">
                Encoding against {invoice.number}
              </p>
              <p className="mt-0.5 text-xs text-ink-400">
                {peso(balance.balance)} outstanding of {peso(balance.total)}
              </p>

              {/* Which invoice — only asked when there's a choice */}
              {open_invoices.length > 1 ? (
                <div className="mt-4">
                  <span className="mb-1.5 block text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-ink-400">
                    Invoice
                  </span>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {open_invoices.map((inv) => {
                      const b = invoiceBalance(inv, ledger[inv.id] ?? []);
                      return (
                        <button
                          key={inv.id}
                          type="button"
                          onClick={() => setInvoiceId(inv.id)}
                          className={cn(
                            "rounded-xl border px-3 py-2 text-left text-xs transition",
                            invoiceId === inv.id
                              ? "border-maroon-700 bg-cream-50 ring-2 ring-maroon-700/15"
                              : "border-cocoa-700/15 bg-cream-50 hover:border-maroon-700/40",
                          )}
                        >
                          <span className="block font-mono font-semibold text-maroon-800">
                            {inv.number}
                          </span>
                          <span className="mt-0.5 block tabular-nums text-ink-400">
                            {peso(b.balance)} outstanding
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {/* Which tranche */}
              {balance.schedule.length > 1 ? (
                <div className="mt-4">
                  <span className="mb-1.5 block text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-ink-400">
                    Apply to
                  </span>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {balance.schedule.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        disabled={t.settled}
                        onClick={() => selectTranche(t.id)}
                        className={cn(
                          "rounded-xl border px-3 py-2 text-left text-xs transition",
                          t.settled
                            ? "cursor-not-allowed border-cocoa-700/10 bg-bone-100/60 text-ink-400"
                            : trancheId === t.id
                              ? "border-maroon-700 bg-cream-50 ring-2 ring-maroon-700/15"
                              : "border-cocoa-700/15 bg-cream-50 hover:border-maroon-700/40",
                        )}
                      >
                        <span className="block font-medium text-ink-900">
                          {t.count > 1 ? (
                            <span className="mr-1.5 rounded-full bg-cocoa-700/10 px-1.5 py-0.5 text-[0.7rem] font-bold uppercase tracking-[0.1em] text-cocoa-700">
                              {installmentSequence(t)}
                            </span>
                          ) : null}
                          {t.label}
                        </span>
                        <span className="mt-0.5 block tabular-nums text-ink-400">
                          {t.settled
                            ? `Paid · ${peso(t.amount)}`
                            : `${peso(t.balance)} due ${formatDateShort(t.due_at)}`}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-ink-400">
                    Amount received (₱)
                  </span>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full rounded-xl border border-cocoa-700/15 bg-cream-50 px-3 py-2 text-right text-sm tabular-nums text-ink-900 outline-none transition focus:border-maroon-700/50 focus:ring-2 focus:ring-maroon-700/15"
                  />
                  {selected && value !== Math.round(selected.balance) ? (
                    <span className="mt-1 block text-[0.7rem] text-cocoa-700">
                      Partial — {peso(selected.balance)} is due on this
                      instalment.
                    </span>
                  ) : null}
                </label>

                <label className="block">
                  <span className="mb-1 block text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-ink-400">
                    Date received
                  </span>
                  <input
                    type="date"
                    value={receivedOn}
                    max={new Date().toISOString().slice(0, 10)}
                    onChange={(e) => setReceivedOn(e.target.value)}
                    className="w-full rounded-xl border border-cocoa-700/15 bg-cream-50 px-3 py-2 text-sm text-ink-900 outline-none transition focus:border-maroon-700/50 focus:ring-2 focus:ring-maroon-700/15"
                  />
                </label>

                <div>
                  <span className="mb-1 block text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-ink-400">
                    How it was paid
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: "cash", label: "Cash" },
                        { id: "bank_transfer", label: "Bank transfer" },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setMethod(m.id)}
                        aria-pressed={method === m.id}
                        className={cn(
                          "rounded-xl border px-3 py-2 text-xs font-medium transition",
                          method === m.id
                            ? "border-maroon-700 bg-cream-50 text-ink-900 ring-2 ring-maroon-700/15"
                            : "border-cocoa-700/15 bg-cream-50 text-ink-400 hover:border-maroon-700/40",
                        )}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {method === "cash" ? (
                  <div>
                    <span className="mb-1 block text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-ink-400">
                      OR number
                    </span>
                    <p className="rounded-xl border border-dashed border-cocoa-700/20 bg-bone-50 px-3 py-2 text-xs text-ink-700">
                      Made by the system when you record it, and printed on the
                      receipt.
                    </p>
                  </div>
                ) : (
                  <label className="block">
                    <span className="mb-1 block text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-ink-400">
                      Bank reference
                    </span>
                    <input
                      value={reference}
                      onChange={(e) => setReference(e.target.value.toUpperCase())}
                      placeholder="BPI-449021"
                      maxLength={40}
                      className="w-full rounded-xl border border-cocoa-700/15 bg-cream-50 px-3 py-2 font-mono text-sm tracking-wide text-ink-900 outline-none transition focus:border-maroon-700/50 focus:ring-2 focus:ring-maroon-700/15"
                    />
                  </label>
                )}
              </div>

              <label className="mt-3 block">
                <span className="mb-1 block text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-ink-400">
                  Note (optional)
                </span>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  maxLength={2000}
                  placeholder="e.g. Handed over at the kickoff session."
                  className="w-full resize-y rounded-xl border border-cocoa-700/15 bg-cream-50 px-3 py-2 text-sm text-ink-900 outline-none transition focus:border-maroon-700/50 focus:ring-2 focus:ring-maroon-700/15"
                />
              </label>

              {error ? (
                <p role="alert" className="mt-3 text-xs font-medium text-maroon-800">
                  {error}
                </p>
              ) : null}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-cocoa-700/10 pt-3">
                <p className="text-[0.7rem] text-ink-400">
                  Posts to the ledger, issues a receipt, and updates the
                  balance. Written to the activity log under your name.
                </p>
                <button
                  type="submit"
                  disabled={!valid || busy}
                  className="inline-flex items-center gap-1.5 rounded-full bg-maroon-800 px-5 py-2 text-xs font-medium text-cream-50 shadow-soft transition hover:-translate-y-0.5 hover:bg-maroon-700 disabled:translate-y-0 disabled:opacity-40"
                >
                  {busy ? "Recording…" : `Record ${peso(value)}`}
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
