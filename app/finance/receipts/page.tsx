import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Payments } from "@/lib/db/store";
import { Reveal } from "@/components/ui/Reveal";
import { TransactionFilters } from "@/components/finance/TransactionFilters";
import {
  FinanceHeader,
  StatusChip,
  MethodChip,
  EmptyState,
} from "@/components/finance/FinanceUI";
import {
  parseFilters,
  filterPayments,
  receiptNumbers,
  isReceiptable,
  summarize,
  peso,
  formatDateTime,
  formatDateShort,
  sourceMeta,
  txSource,
} from "@/lib/finance";
import { cn } from "@/lib/utils";
import { IconArrowRight, IconMail } from "@/components/icons/Icon";

export const metadata: Metadata = { title: "Finance · Receipts" };
export const dynamic = "force-dynamic";

/**
 * Every receipt MCPS has issued, newest first.
 *
 * A receipt exists for money that actually moved — verified payments
 * and refunds. Numbers come from receiptNumbers() over the whole ledger
 * so they match what the customer was issued, whatever filter is on.
 */
export default async function ReceiptsPage({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const all = await Payments.listAll();
  const numbers = receiptNumbers(all);

  const receiptable = all.filter(isReceiptable);
  const filters = parseFilters(searchParams);
  const rows = filterPayments(receiptable, filters);
  const totals = summarize(rows);

  // Group by calendar month so the list reads like a receipt book.
  const groups = new Map<string, { label: string; rows: typeof rows }>();
  for (const p of rows) {
    const d = new Date(p.created_at);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const g = groups.get(key) ?? {
      label: d.toLocaleDateString("en-PH", { month: "long", year: "numeric" }),
      rows: [],
    };
    g.rows.push(p);
    groups.set(key, g);
  }

  return (
    <>
      <Reveal>
        <FinanceHeader
          script="proof of payment,"
          title="Receipts."
          blurb="One numbered receipt per payment collected, grouped by month. Open any receipt to view or print the issued document."
          actions={
            <span className="rounded-full border border-cocoa-700/15 bg-bone-50 px-4 py-2 text-xs text-ink-400">
              {receiptable.length.toLocaleString()} issued all-time
            </span>
          }
        />
      </Reveal>

      <Reveal>
        <Suspense
          fallback={
            <div className="h-48 animate-pulse rounded-3xl border border-cocoa-700/10 bg-bone-50" />
          }
        >
          <TransactionFilters
            filters={filters}
            resultCount={rows.length}
            totalCount={receiptable.length}
            basePath="/finance/receipts"
            searchPlaceholder="Search receipt no., payer, email, or amount…"
          />
        </Suspense>
      </Reveal>

      <Reveal>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <Total label="Receipts shown" value={rows.length.toLocaleString()} />
          <Total label="Collected" value={peso(totals.verifiedRevenue)} strong />
          <Total label="Refunded back" value={peso(totals.refundedTotal)} />
        </div>
      </Reveal>

      {rows.length === 0 ? (
        <Reveal>
          <div className="mt-6">
            <EmptyState
              text="no receipts here"
              sub="Try widening the date range or clearing a filter."
            />
          </div>
        </Reveal>
      ) : (
        [...groups.entries()].map(([key, group]) => (
          <Reveal key={key}>
            <section className="mt-8">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-display text-lg text-ink-900">
                  {group.label}
                </h2>
                <p className="text-xs text-ink-400 tabular-nums">
                  {group.rows.length} receipt{group.rows.length === 1 ? "" : "s"} ·{" "}
                  {peso(
                    group.rows
                      .filter((p) => p.status === "verified")
                      .reduce((a, p) => a + p.amount, 0),
                  )}{" "}
                  collected
                </p>
              </div>

              <ul className="divide-y divide-cocoa-700/8 overflow-hidden rounded-3xl border border-cocoa-700/10 bg-bone-50 px-5 shadow-soft">
                {group.rows.map((p) => (
                  <li key={p.id}>
                    <Link
                      href={`/finance/receipts/${p.id}`}
                      className="group flex flex-wrap items-center gap-4 py-4"
                    >
                      <span className="w-36 shrink-0 font-mono text-xs font-semibold text-maroon-800">
                        {numbers.get(p.id)}
                      </span>

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-ink-900">
                          {p.description ?? "Payment"}
                        </p>
                        <p className="truncate text-xs text-ink-400">
                          {p.payer_name ?? "Guest"}
                          {p.payer_email ? ` · ${p.payer_email}` : ""}
                        </p>
                      </div>

                      <div className="hidden shrink-0 text-right sm:block">
                        <p className="text-xs text-ink-400">
                          {formatDateShort(p.created_at)}
                        </p>
                        <p className="text-[0.6rem] uppercase tracking-[0.16em] text-ink-400">
                          {sourceMeta[txSource(p)].label}
                        </p>
                      </div>

                      <MethodChip method={p.method} />

                      <span
                        className={cn(
                          "w-24 shrink-0 text-right font-display text-base tabular-nums",
                          p.status === "refunded"
                            ? "text-ink-400 line-through"
                            : "text-ink-900",
                        )}
                      >
                        {peso(p.amount)}
                      </span>

                      <StatusChip status={p.status} />

                      <IconArrowRight className="h-4 w-4 shrink-0 text-ink-400 transition group-hover:translate-x-0.5 group-hover:text-maroon-800" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </Reveal>
        ))
      )}

      <Reveal>
        <p className="mt-8 inline-flex items-center gap-2 rounded-2xl border border-cocoa-700/10 bg-bone-100/60 px-4 py-3 text-xs text-ink-400">
          <IconMail className="h-3.5 w-3.5 shrink-0" />
          Receipt numbers are issued in order of payment date and never
          reassigned — {formatDateTime(new Date().toISOString())} as of this view.
        </p>
      </Reveal>
    </>
  );
}

function Total({
  label,
  value,
  strong,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border p-4",
        strong
          ? "border-maroon-700/20 bg-maroon-50/60"
          : "border-cocoa-700/10 bg-bone-50",
      )}
    >
      <p className="text-[0.58rem] font-semibold uppercase tracking-[0.2em] text-ink-400">
        {label}
      </p>
      <p className="mt-0.5 font-display text-xl text-ink-900 tabular-nums">
        {value}
      </p>
    </div>
  );
}
