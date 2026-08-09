"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import type { Invoice, InvoiceStatus, Payment } from "@/lib/db/store";
import {
  peso,
  formatDateShort,
  formatDateTime,
  methodLabel,
  invoiceStatusMeta,
  invoiceBalance,
  isOverdue,
} from "@/lib/finance";
import { CashPaymentEncoder } from "@/components/finance/CashPaymentEncoder";
import { IconChevronDown, IconClock, IconCheck } from "@/components/icons/Icon";

/**
 * Invoices raised against an engagement.
 *
 * Unlike a ledger payment, an invoice legitimately moves through states
 * — it's a claim on money, not a record of money received — so the
 * status controls live here. Each change is audit-logged server-side.
 *
 * `ledger` carries the payments already applied, keyed by invoice id.
 * The balance shown is computed from those rows rather than from the
 * status flag: a part-paid invoice is neither "sent" nor "paid", and
 * pretending otherwise is how a downpayment goes missing.
 */
export function InvoiceList({
  invoices,
  ledger = {},
}: {
  invoices: Invoice[];
  ledger?: Record<string, Payment[]>;
}) {
  if (invoices.length === 0) {
    return (
      <div className="rounded-3xl border-2 border-dashed border-cocoa-700/15 bg-bone-50/60 p-8 text-center">
        <p className="font-script text-2xl text-cocoa-700/80 -rotate-2">
          nothing billed yet
        </p>
        <p className="mt-2 text-sm text-ink-400">
          Encode the first invoice for this engagement above.
        </p>
      </div>
    );
  }

  return (
    <ul className="space-y-3">
      {invoices.map((inv) => (
        <InvoiceRow
          key={inv.id}
          invoice={inv}
          payments={ledger[inv.id] ?? []}
        />
      ))}
    </ul>
  );
}

/**
 * "Paid" is no longer something anyone clicks.
 *
 * An invoice settles when the payments applied to it cover its amount —
 * whether they arrived through the gateway or were encoded by finance.
 * Leaving a manual button here meant an invoice could claim to be
 * settled with no money behind it, and the next recorded payment would
 * silently contradict it.
 */
const NEXT_STATUS: Record<InvoiceStatus, InvoiceStatus[]> = {
  draft: ["sent", "void"],
  sent: ["draft", "void"],
  paid: [],
  void: ["draft"],
};

function InvoiceRow({
  invoice,
  payments,
}: {
  invoice: Invoice;
  payments: Payment[];
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [busy, setBusy] = React.useState<InvoiceStatus | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const balance = invoiceBalance(invoice, payments);
  const overdue =
    isOverdue(invoice) || balance.schedule.some((t) => t.overdue);
  const meta = invoiceStatusMeta[invoice.status]!;
  const partly = balance.paid > 0 && !balance.settled;

  async function setStatus(status: InvoiceStatus) {
    setBusy(status);
    setError(null);
    try {
      const res = await fetch(`/api/finance/invoices/${invoice.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.ok) {
        setError(j?.error ?? "Could not update — try again.");
        setBusy(null);
        return;
      }
      setBusy(null);
      router.refresh();
    } catch {
      setError("Network error.");
      setBusy(null);
    }
  }

  return (
    <li className="overflow-hidden rounded-2xl border border-cocoa-700/10 bg-bone-50 shadow-soft">
      <div className="flex flex-wrap items-center gap-3 p-4">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
        >
          <IconChevronDown
            className={cn(
              "h-4 w-4 shrink-0 text-ink-400 transition-transform",
              open && "rotate-180",
            )}
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-maroon-800">
                {invoice.number}
              </span>
              <span
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-[0.55rem] font-bold uppercase tracking-[0.16em] ring-1",
                  meta.chip,
                )}
              >
                {meta.label}
              </span>
              {overdue ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-gold-500/20 px-2.5 py-0.5 text-[0.55rem] font-bold uppercase tracking-[0.16em] text-cocoa-900">
                  <IconClock className="h-3 w-3" />
                  Overdue
                </span>
              ) : null}
              {partly ? (
                <span className="rounded-full bg-cocoa-700/10 px-2.5 py-0.5 text-[0.55rem] font-bold uppercase tracking-[0.16em] text-cocoa-700">
                  Part paid
                </span>
              ) : null}
            </div>
            <p className="mt-1 truncate text-xs text-ink-400">
              Issued {formatDateShort(invoice.issued_at)} ·{" "}
              {invoice.installments.length > 1
                ? `${invoice.installments.length} instalments`
                : `due ${formatDateShort(invoice.due_at)}`}{" "}
              · {invoice.items.length} line item
              {invoice.items.length === 1 ? "" : "s"}
            </p>
          </div>
        </button>

        <div className="shrink-0 text-right">
          <span
            className={cn(
              "block font-display text-lg tabular-nums",
              invoice.status === "void"
                ? "text-ink-400 line-through"
                : "text-ink-900",
            )}
          >
            {peso(invoice.amount)}
          </span>
          {invoice.status !== "void" ? (
            <span
              className={cn(
                "block text-[0.62rem] tabular-nums",
                balance.settled ? "text-maroon-800" : "text-ink-400",
              )}
            >
              {balance.settled
                ? "Settled in full"
                : `${peso(balance.balance)} outstanding`}
            </span>
          ) : null}
        </div>
      </div>

      {/* Collection progress — visible without expanding the row. */}
      {invoice.status !== "void" && invoice.status !== "draft" ? (
        <div className="px-4 pb-3">
          <div className="h-1.5 overflow-hidden rounded-full bg-bone-100">
            <div
              style={{ width: `${Math.round(balance.progress * 100)}%` }}
              className={cn(
                "h-full rounded-full transition-all",
                balance.settled
                  ? "bg-maroon-700"
                  : "bg-gradient-to-r from-cocoa-700 to-gold-500",
              )}
            />
          </div>
          <p className="mt-1 text-[0.6rem] uppercase tracking-[0.16em] text-ink-400">
            {peso(balance.paid)} collected of {peso(balance.total)}
          </p>
        </div>
      ) : null}

      <AnimatePresence>
        {open ? (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="border-t border-cocoa-700/10 bg-bone-100/40 p-4">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left">
                    <th className="pb-2 text-[0.55rem] font-semibold uppercase tracking-[0.18em] text-ink-400">
                      Description
                    </th>
                    <th className="pb-2 text-right text-[0.55rem] font-semibold uppercase tracking-[0.18em] text-ink-400">
                      Qty
                    </th>
                    <th className="pb-2 text-right text-[0.55rem] font-semibold uppercase tracking-[0.18em] text-ink-400">
                      Unit
                    </th>
                    <th className="pb-2 text-right text-[0.55rem] font-semibold uppercase tracking-[0.18em] text-ink-400">
                      Total
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cocoa-700/8">
                  {invoice.items.map((it, i) => (
                    <tr key={i}>
                      <td className="py-2 text-ink-900">{it.description}</td>
                      <td className="py-2 text-right tabular-nums text-ink-400">
                        {it.quantity}
                      </td>
                      <td className="py-2 text-right tabular-nums text-ink-400">
                        {peso(it.unit_amount)}
                      </td>
                      <td className="py-2 text-right tabular-nums text-ink-900">
                        {peso(it.quantity * it.unit_amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={3} className="pt-3 text-right text-xs text-ink-400">
                      Invoice total
                    </td>
                    <td className="pt-3 text-right">
                      <span className="font-display text-lg tabular-nums text-ink-900">
                        {peso(invoice.amount)}
                      </span>
                    </td>
                  </tr>
                </tfoot>
              </table>

              {/* Payment plan */}
              <div className="mt-5 border-t border-cocoa-700/10 pt-4">
                <p className="text-[0.55rem] font-semibold uppercase tracking-[0.18em] text-ink-400">
                  Payment plan
                </p>
                <ul className="mt-2 space-y-1.5">
                  {balance.schedule.map((t) => (
                    <li
                      key={t.id}
                      className={cn(
                        "flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs",
                        t.settled
                          ? "bg-maroon-50/60"
                          : t.overdue
                            ? "bg-gold-500/15"
                            : "bg-bone-50",
                      )}
                    >
                      <span className="inline-flex items-center gap-2 text-ink-900">
                        {t.settled ? (
                          <IconCheck className="h-3.5 w-3.5 text-maroon-800" />
                        ) : (
                          <span className="h-1.5 w-1.5 rounded-full bg-cocoa-400" />
                        )}
                        {t.label}
                        <span className="text-ink-400">
                          due {formatDateShort(t.due_at)}
                        </span>
                        {t.overdue ? (
                          <span className="font-semibold uppercase tracking-[0.14em] text-cocoa-900">
                            overdue
                          </span>
                        ) : null}
                      </span>
                      <span className="tabular-nums text-ink-900">
                        {t.settled ? (
                          <span className="text-maroon-800">
                            {peso(t.amount)} paid
                          </span>
                        ) : (
                          <>
                            {peso(t.balance)}
                            {t.paid > 0 ? (
                              <span className="text-ink-400">
                                {" "}
                                of {peso(t.amount)}
                              </span>
                            ) : null}
                          </>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Money received against it */}
              {payments.length > 0 ? (
                <div className="mt-4 border-t border-cocoa-700/10 pt-4">
                  <p className="text-[0.55rem] font-semibold uppercase tracking-[0.18em] text-ink-400">
                    Payments received
                  </p>
                  <ul className="mt-2 divide-y divide-cocoa-700/8">
                    {payments.map((p) => (
                      <li
                        key={p.id}
                        className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
                      >
                        <span className="min-w-0">
                          <span className="block text-ink-900">
                            {methodLabel(p.method)} · {p.reference}
                          </span>
                          <span className="block text-ink-400">
                            {formatDateTime(p.created_at)} · recorded by{" "}
                            {p.reviewed_by ?? "the system"}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-3">
                          <span className="tabular-nums text-ink-900">
                            {peso(p.amount)}
                          </span>
                          <Link
                            href={`/finance/transactions/${p.id}`}
                            className="rounded-full bg-bone-100 px-2.5 py-1 text-[0.6rem] font-semibold uppercase tracking-[0.14em] text-cocoa-700 transition hover:bg-bone-200"
                          >
                            Receipt
                          </Link>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {/* Manual encoding — cash and bank transfers */}
              {invoice.status !== "void" && invoice.status !== "draft" ? (
                <div className="mt-4 border-t border-cocoa-700/10 pt-4">
                  <CashPaymentEncoder invoice={invoice} payments={payments} />
                </div>
              ) : null}

              {invoice.notes ? (
                <p className="mt-3 rounded-xl bg-bone-50 p-3 text-xs text-ink-400">
                  {invoice.notes}
                </p>
              ) : null}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-[0.62rem] uppercase tracking-[0.18em] text-ink-400">
                  Raised by {invoice.created_by}
                  {invoice.paid_at
                    ? ` · settled ${formatDateShort(invoice.paid_at)}`
                    : ""}
                </p>
                <Link
                  href={`/finance/invoices/${invoice.id}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-cocoa-700/20 px-3.5 py-1.5 text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-cocoa-700 transition hover:border-maroon-700 hover:text-maroon-800"
                >
                  Open invoice document
                </Link>
              </div>

              {/* Lifecycle controls */}
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-cocoa-700/10 pt-3">
                <span className="text-[0.6rem] uppercase tracking-[0.18em] text-ink-400">
                  {NEXT_STATUS[invoice.status].length === 0
                    ? `${meta.blurb} — settled by the payments above`
                    : `${meta.blurb} — move to:`}
                </span>
                {NEXT_STATUS[invoice.status].map((s) => (
                  <button
                    key={s}
                    type="button"
                    disabled={busy !== null}
                    onClick={() => setStatus(s)}
                    className={cn(
                      "rounded-full px-3 py-1.5 text-[0.62rem] font-semibold uppercase tracking-[0.14em] transition disabled:opacity-40",
                      s === "paid"
                        ? "bg-maroon-800 text-cream-50 hover:bg-maroon-700"
                        : s === "void"
                          ? "border border-cocoa-700/25 text-cocoa-700 hover:border-cocoa-900 hover:text-cocoa-900"
                          : "bg-bone-100 text-ink-900 hover:bg-bone-200",
                    )}
                  >
                    {busy === s
                      ? "Saving…"
                      : invoiceStatusMeta[s]?.label ?? s}
                  </button>
                ))}
              </div>

              {error ? (
                <p role="alert" className="mt-2 text-xs font-medium text-maroon-800">
                  {error}
                </p>
              ) : null}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </li>
  );
}
