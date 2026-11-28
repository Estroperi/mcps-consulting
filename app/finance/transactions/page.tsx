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
  filtersToQuery,
  summarize,
  receiptNumbers,
  peso,
  formatDateTime,
  sourceMeta,
  txSource,
  methodLabel,
} from "@/lib/finance";
import { cn } from "@/lib/utils";
import { IconArrowRight } from "@/components/icons/Icon";

export const metadata: Metadata = { title: "Finance · Transactions" };
export const dynamic = "force-dynamic";

const PER_PAGE = 25;

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const all = await Payments.listAll();
  const filters = parseFilters(searchParams);
  const rows = filterPayments(all, filters);
  // Numbered over the whole ledger so the number shown here is the one
  // on the customer's receipt, whatever filter is applied.
  const numbers = receiptNumbers(all);

  // Totals reflect the *filtered* set — that's what an accountant is
  // reconciling against, not the whole book.
  const totals = summarize(rows);

  const pageParam = Number(
    Array.isArray(searchParams.page) ? searchParams.page[0] : searchParams.page,
  );
  const pageCount = Math.max(1, Math.ceil(rows.length / PER_PAGE));
  const page = Math.min(
    Math.max(Number.isFinite(pageParam) ? pageParam : 1, 1),
    pageCount,
  );
  const slice = rows.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  const baseQuery = filtersToQuery(filters);
  const pageHref = (n: number) =>
    `/finance/transactions?${[baseQuery, n > 1 ? `page=${n}` : ""]
      .filter(Boolean)
      .join("&")}`;

  return (
    <>
      <Reveal>
        <FinanceHeader
          script="every peso,"
          title="Transactions."
          blurb="The complete ledger. Filter it down, open any transaction for its full audit trail, or export exactly what you're looking at."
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
            totalCount={all.length}
          />
        </Suspense>
      </Reveal>

      {/* Running totals for the current filter */}
      <Reveal>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Total label="Net revenue" value={peso(totals.netRevenue)} strong />
          <Total
            label="Collected"
            value={peso(totals.verifiedRevenue)}
            sub={`${totals.counts.verified} txn`}
          />
          <Total
            label="Average ticket"
            value={peso(totals.averageTicket)}
            sub={`across ${totals.count} txn`}
          />
          <Total
            label="Receipts issued"
            value={totals.counts.verified.toLocaleString()}
            sub="one per payment"
          />
        </div>
      </Reveal>

      {/* ─── Ledger ─────────────────────────────────────────────────── */}
      <Reveal>
        <div className="mt-6">
          {slice.length === 0 ? (
            <EmptyState
              text="nothing matches"
              sub="Try widening the date range or clearing a filter."
            />
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden overflow-hidden rounded-3xl border border-cocoa-700/10 bg-bone-50 shadow-soft lg:block">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[56rem] text-sm">
                    <thead>
                      <tr className="border-b border-cocoa-700/10 bg-bone-100/60 text-left">
                        <Th>Submitted</Th>
                        <Th>Reference</Th>
                        <Th>Line item</Th>
                        <Th>Payer</Th>
                        <Th className="text-right">Amount</Th>
                        <Th>Status</Th>
                        <Th />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-cocoa-700/8">
                      {slice.map((p) => (
                        <tr
                          key={p.id}
                          className="group transition-colors hover:bg-bone-100/60"
                        >
                          <Td>
                            <span className="whitespace-nowrap text-xs text-ink-400">
                              {formatDateTime(p.created_at)}
                            </span>
                            <span className="mt-0.5 block font-mono text-[0.7rem] text-maroon-800">
                              {numbers.get(p.id)}
                            </span>
                          </Td>
                          <Td>
                            <div className="flex flex-col gap-1">
                              <MethodChip method={p.method} />
                              <span className="font-mono text-[0.7rem] text-ink-900">
                                {p.reference}
                              </span>
                            </div>
                          </Td>
                          <Td>
                            {/* Only Learning Hub money names a product.
                                Everything else is billed against a
                                contract, so the row says so and the
                                detail page opens the invoice. */}
                            {p.course_id ? (
                              <>
                                <span className="block max-w-[16rem] truncate font-medium text-ink-900">
                                  {p.description ?? "Payment"}
                                </span>
                                <span className="text-[0.7rem] uppercase tracking-[0.08em] text-ink-400">
                                  {sourceMeta[txSource(p)].label}
                                </span>
                              </>
                            ) : (
                              <>
                                <span className="block font-medium text-ink-400">
                                  {methodLabel(p.method)} payment
                                </span>
                                <span className="text-[0.7rem] uppercase tracking-[0.08em] text-ink-400">
                                  No line item · open to manage invoice
                                </span>
                              </>
                            )}
                          </Td>
                          <Td>
                            {/* Straight to everything this person owes
                                and has paid, without going via a lead. */}
                            {p.payer_email ? (
                              <Link
                                href={`/finance/customers/${encodeURIComponent(p.payer_email)}`}
                                className="block max-w-[13rem] truncate font-medium text-maroon-800 hover:underline"
                              >
                                {p.payer_name ?? p.payer_email}
                              </Link>
                            ) : (
                              <span className="block max-w-[13rem] truncate text-ink-900">
                                {p.payer_name ?? "Guest"}
                              </span>
                            )}
                            <span className="block max-w-[13rem] truncate text-xs text-ink-400">
                              {p.payer_email ?? "—"}
                            </span>
                          </Td>
                          <Td className="text-right">
                            <span className="font-display text-base tabular-nums text-ink-900">
                              {peso(p.amount)}
                            </span>
                          </Td>
                          <Td>
                            <StatusChip status={p.status} />
                            {p.reviewed_by ? (
                              <span className="mt-1 block max-w-[9rem] truncate text-[0.7rem] uppercase tracking-[0.08em] text-ink-400">
                                by {p.reviewed_by}
                              </span>
                            ) : null}
                          </Td>
                          <Td className="text-right">
                            <Link
                              href={`/finance/transactions/${p.id}`}
                              aria-label={`Open transaction ${p.reference}`}
                              className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-3 py-1.5 text-[0.7rem] font-semibold uppercase tracking-[0.08em] text-maroon-800 transition group-hover:bg-maroon-50"
                            >
                              Open
                              <IconArrowRight className="h-3 w-3 transition group-hover:translate-x-0.5" />
                            </Link>
                          </Td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Mobile cards */}
              <ul className="space-y-3 lg:hidden">
                {slice.map((p) => (
                  <li key={p.id}>
                    <Link
                      href={`/finance/transactions/${p.id}`}
                      className="block rounded-2xl border border-cocoa-700/10 bg-bone-50 p-4 transition hover:shadow-soft"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <MethodChip method={p.method} />
                        <StatusChip status={p.status} />
                        <span className="ml-auto font-display text-lg text-ink-900 tabular-nums">
                          {peso(p.amount)}
                        </span>
                      </div>
                      <p
                        className={cn(
                          "mt-2 font-medium",
                          p.course_id ? "text-ink-900" : "text-ink-400",
                        )}
                      >
                        {p.course_id
                          ? (p.description ?? "Payment")
                          : `${methodLabel(p.method)} payment · manage invoice`}
                      </p>
                      <p className="text-xs text-ink-400">
                        {p.payer_name ?? "Guest"}
                        {p.payer_email ? ` · ${p.payer_email}` : ""}
                      </p>
                      <p className="mt-1 font-mono text-[0.72rem] text-ink-400">
                        {p.reference} · {formatDateTime(p.created_at)}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </Reveal>

      {/* ─── Pagination ─────────────────────────────────────────────── */}
      {pageCount > 1 ? (
        <Reveal>
          <nav
            aria-label="Ledger pages"
            className="mt-6 flex flex-wrap items-center justify-between gap-3"
          >
            <p className="text-xs text-ink-400 tabular-nums">
              Showing {(page - 1) * PER_PAGE + 1}–
              {Math.min(page * PER_PAGE, rows.length)} of{" "}
              {rows.length.toLocaleString()}
            </p>
            <div className="flex items-center gap-1.5">
              <PageLink href={pageHref(page - 1)} disabled={page === 1}>
                Previous
              </PageLink>
              {Array.from({ length: pageCount }, (_, i) => i + 1)
                // Keep the control compact: first, last, and a window around current.
                .filter(
                  (n) =>
                    n === 1 ||
                    n === pageCount ||
                    Math.abs(n - page) <= 1,
                )
                .map((n, i, arr) => (
                  <span key={n} className="flex items-center gap-1.5">
                    {i > 0 && n - arr[i - 1]! > 1 ? (
                      <span className="px-1 text-ink-400">…</span>
                    ) : null}
                    <Link
                      href={pageHref(n)}
                      aria-current={n === page ? "page" : undefined}
                      className={cn(
                        "grid h-8 min-w-8 place-items-center rounded-full px-2 text-xs font-medium tabular-nums transition",
                        n === page
                          ? "bg-cocoa-900 text-cream-50"
                          : "border border-cocoa-700/15 text-ink-900 hover:border-maroon-700/40 hover:text-maroon-800",
                      )}
                    >
                      {n}
                    </Link>
                  </span>
                ))}
              <PageLink href={pageHref(page + 1)} disabled={page === pageCount}>
                Next
              </PageLink>
            </div>
          </nav>
        </Reveal>
      ) : null}
    </>
  );
}

function Total({
  label,
  value,
  sub,
  strong,
}: {
  label: string;
  value: string;
  sub?: string;
  strong?: boolean;
}) {
  return (
    <div
      className={cn(
        "stat-tile rounded-2xl border p-4",
        strong
          ? "border-maroon-700/20 bg-maroon-50/60"
          : "border-cocoa-700/10 bg-bone-50",
      )}
    >
      <p className="text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-ink-400">
        {label}
      </p>
      <p className="mt-0.5 font-display text-xl text-ink-900 tabular-nums">
        {value}
      </p>
      {sub ? <p className="text-[0.7rem] text-ink-400">{sub}</p> : null}
    </div>
  );
}

function Th({
  children,
  className,
}: {
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <th
      scope="col"
      className={cn(
        "px-4 py-3 text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-ink-400",
        className,
      )}
    >
      {children}
    </th>
  );
}

function Td({
  children,
  className,
}: {
  children?: React.ReactNode;
  className?: string;
}) {
  return <td className={cn("px-4 py-3 align-top", className)}>{children}</td>;
}

function PageLink({
  href,
  disabled,
  children,
}: {
  href: string;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  if (disabled) {
    return (
      <span className="cursor-not-allowed rounded-full border border-cocoa-700/10 px-3 py-1.5 text-xs text-ink-400 opacity-50">
        {children}
      </span>
    );
  }
  return (
    <Link
      href={href}
      className="rounded-full border border-cocoa-700/15 px-3 py-1.5 text-xs font-medium text-ink-900 transition hover:border-maroon-700/40 hover:text-maroon-800"
    >
      {children}
    </Link>
  );
}
