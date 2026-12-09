"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import type { Invoice, Payment } from "@/lib/db/store";
import {
  peso,
  invoiceBalance,
  installmentSequence,
  formatDateShort,
  paymentMethodLabel,
} from "@/lib/finance";
import { OnlinePaySheet } from "@/components/dashboard/OnlinePaySheet";
import {
  IconCheck,
  IconClock,
  IconArrowRight,
  IconArrowUpRight,
} from "@/components/icons/Icon";
import { cn } from "@/lib/utils";

/**
 * One invoice, from the paying end.
 *
 * Shows what was agreed, what's been paid, and what's still owed — then
 * lets the customer pay the next tranche online through Xendit. There is
 * no "enter a reference number" path any more (client, 28 November
 * 2026): online money is confirmed by Xendit itself, and cash or a bank
 * deposit is recorded by the accountant, who issues the OR.
 */
export function InvoicePayPanel({
  invoice,
  payments,
  online = false,
}: {
  invoice: Invoice;
  payments: Payment[];
  /** Xendit checkout is set up (XENDIT_SECRET_KEY): offer "Pay online". */
  online?: boolean;
}) {
  const router = useRouter();
  const balance = invoiceBalance(invoice, payments);
  const [onlineOpen, setOnlineOpen] = React.useState(false);
  const [receipt, setReceipt] = React.useState<string | null>(null);
  const paidWhileOpen = React.useRef(false);

  const next = balance.next;

  const onlinePaid = React.useCallback((href: string) => {
    setReceipt(href);
    paidWhileOpen.current = true;
  }, []);

  function closeSheet() {
    setOnlineOpen(false);
    if (paidWhileOpen.current) {
      paidWhileOpen.current = false;
      router.refresh();
    }
  }

  return (
    <article
      className={cn(
        "card p-6",
        balance.settled && "border-maroon-700/20 bg-maroon-50/20",
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold text-maroon-800">
              {invoice.number}
            </span>
            {balance.settled ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-maroon-50 px-2.5 py-0.5 text-[0.7rem] font-bold uppercase tracking-[0.08em] text-maroon-800">
                <IconCheck className="h-3 w-3" /> Paid in full
              </span>
            ) : (
              <span className="rounded-full bg-gold-500/20 px-2.5 py-0.5 text-[0.7rem] font-bold uppercase tracking-[0.08em] text-cocoa-900">
                {peso(balance.balance)} due
              </span>
            )}
          </div>
          <h3 className="mt-1.5 font-display text-xl text-ink-900">
            {invoice.lead_title}
          </h3>
          <p className="mt-1 text-xs text-ink-400">
            Issued {formatDateShort(invoice.issued_at)} · {invoice.organization}
          </p>
          <Link
            href={`/dashboard/invoices/${invoice.id}`}
            className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-maroon-800 underline-grow"
          >
            View / print invoice
            <IconArrowUpRight className="h-3 w-3" />
          </Link>
        </div>
        <div className="text-right">
          <p className="text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-ink-400">
            Contract total
          </p>
          <p className="font-display text-2xl tabular-nums text-ink-900">
            {peso(balance.total)}
          </p>
        </div>
      </div>

      {/* Progress */}
      <div className="mt-5">
        <div className="h-2 overflow-hidden rounded-full bg-bone-100">
          <div
            style={{ width: `${Math.round(balance.progress * 100)}%` }}
            className={cn(
              "h-full rounded-full transition-all",
              balance.settled
                ? "bg-maroon-700"
                : "bg-gradient-to-r from-maroon-800 to-gold-500",
            )}
          />
        </div>
        <div className="mt-1.5 flex justify-between text-[0.72rem] uppercase tracking-[0.08em] text-ink-400">
          <span>{peso(balance.paid)} paid</span>
          <span>{Math.round(balance.progress * 100)}%</span>
        </div>
      </div>

      {/* Schedule */}
      <ul className="mt-5 space-y-1.5">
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
            <span className="inline-flex items-center gap-2">
              {t.settled ? (
                <IconCheck className="h-3.5 w-3.5 text-maroon-800" />
              ) : (
                <IconClock className="h-3.5 w-3.5 text-cocoa-600" />
              )}
              {t.count > 1 ? (
                <span className="rounded-full bg-cocoa-700/10 px-2 py-0.5 text-[0.7rem] font-bold uppercase tracking-[0.12em] text-cocoa-700">
                  {installmentSequence(t)}
                </span>
              ) : null}
              <span className="text-ink-900">{t.label}</span>
              <span className="text-ink-400">
                {t.settled ? "paid" : `due ${formatDateShort(t.due_at)}`}
              </span>
              {t.overdue ? (
                <span className="font-semibold uppercase tracking-[0.08em] text-cocoa-900">
                  overdue
                </span>
              ) : null}
            </span>
            <span className="tabular-nums text-ink-900">
              {t.settled ? peso(t.amount) : peso(t.balance)}
            </span>
          </li>
        ))}
      </ul>

      {/* Receipts already issued */}
      {payments.length > 0 ? (
        <ul className="mt-4 divide-y divide-cocoa-700/8 border-t border-cocoa-700/8 pt-2">
          {payments.map((p) => (
            <li
              key={p.id}
              className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
            >
              <span className="text-ink-400">
                {paymentMethodLabel(p)} · {formatDateShort(p.created_at)} ·{" "}
                <span className="font-mono">{p.reference}</span>
              </span>
              <span className="inline-flex items-center gap-3">
                <span className="tabular-nums text-ink-900">
                  {peso(p.amount)}
                </span>
                <Link
                  href={`/dashboard/receipts/${p.id}`}
                  className="inline-flex items-center gap-1 rounded-full bg-bone-100 px-2.5 py-1 text-[0.7rem] font-semibold uppercase tracking-[0.08em] text-cocoa-700 transition hover:bg-bone-200"
                >
                  Receipt
                  <IconArrowUpRight className="h-3 w-3" />
                </Link>
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      {/* Action */}
      {!balance.settled && next ? (
        <div className="mt-5 flex flex-wrap items-center justify-end gap-3 border-t border-cocoa-700/8 pt-4">
          <p className="mr-auto max-w-sm text-xs text-ink-400">
            Paying in cash or by bank deposit? Hand it to our accountant, who
            records it and gives you the official receipt.
          </p>
          {online ? (
            <button
              type="button"
              onClick={() => setOnlineOpen(true)}
              className="btn-primary text-xs"
            >
              Pay {peso(next.balance)} online
              <IconArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <p className="rounded-full bg-bone-100 px-4 py-2 text-xs font-medium text-cocoa-700">
              Online payment opens soon
            </p>
          )}
        </div>
      ) : null}

      <AnimatePresence>
        {receipt ? (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-maroon-50 px-4 py-3"
          >
            <p className="inline-flex items-center gap-2 text-xs font-medium text-maroon-800">
              <IconCheck className="h-4 w-4" />
              Payment recorded — your receipt is ready.
            </p>
            <Link
              href={receipt}
              className="inline-flex items-center gap-1.5 rounded-full bg-maroon-800 px-4 py-1.5 text-xs font-medium text-cream-50 transition hover:bg-maroon-700"
            >
              View receipt
              <IconArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {next && online ? (
        <OnlinePaySheet
          open={onlineOpen}
          invoiceId={invoice.id}
          installmentId={next.id}
          itemLabel={`${invoice.number} — ${next.label}`}
          onClose={closeSheet}
          onPaid={onlinePaid}
        />
      ) : null}
    </article>
  );
}
