import type { Metadata } from "next";
import Link from "next/link";
import { Invoices, Payments } from "@/lib/db/store";
import { forecastRevenue } from "@/lib/forecast";
import { Reveal } from "@/components/ui/Reveal";
import { RevenueChart } from "@/components/finance/RevenueChart";
import {
  FinanceHeader,
  Panel,
  StatCard,
  ShareBars,
  EmptyState,
} from "@/components/finance/FinanceUI";
import {
  summarize,
  monthlyBuckets,
  methodMix,
  sourceMix,
  topLineItems,
  peso,
  formatDuration,
  methodMeta,
  sourceMeta,
} from "@/lib/finance";
import { cn } from "@/lib/utils";
import {
  IconLightning,
  IconCheck,
  IconClock,
  IconArrowRight,
  IconSparkle,
} from "@/components/icons/Icon";

export const metadata: Metadata = { title: "Finance · Reports" };
export const dynamic = "force-dynamic";

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: { year?: string };
}) {
  const all = await Payments.listAll();

  // Which years actually have transactions — no empty year tabs.
  const years = [
    ...new Set(all.map((p) => new Date(p.created_at).getFullYear())),
  ].sort((a, b) => b - a);
  const currentYear = new Date().getFullYear();
  if (years.length === 0) years.push(currentYear);

  const requested = Number(searchParams.year);
  const year = years.includes(requested) ? requested : years[0]!;

  const inYear = all.filter(
    (p) => new Date(p.created_at).getFullYear() === year,
  );
  const yearStats = summarize(inYear);

  const priorYear = all.filter(
    (p) => new Date(p.created_at).getFullYear() === year - 1,
  );
  const priorStats = summarize(priorYear);

  // One statement row per month that had activity.
  const months = MONTH_NAMES.map((name, idx) => {
    const rows = inYear.filter(
      (p) => new Date(p.created_at).getMonth() === idx,
    );
    return { idx, name, rows, stats: summarize(rows) };
  }).filter((m) => m.rows.length > 0);

  const buckets = monthlyBuckets(inYear, 12).map((b, i) => ({
    ...b,
    // Relabel to this report's year rather than a rolling window.
    label: MONTH_NAMES[i]!.slice(0, 3),
    key: `${year}-${String(i + 1).padStart(2, "0")}`,
  }));

  // Recompute buckets against the selected year explicitly.
  for (const b of buckets) {
    b.revenue = 0;
    b.count = 0;
  }
  for (const p of inYear) {
    const b = buckets[new Date(p.created_at).getMonth()]!;
    b.count++;
    if (p.status === "verified") b.revenue += p.amount;
    else if (p.status === "refunded") b.revenue -= p.amount;
  }

  const bestMonth = months.reduce<(typeof months)[number] | null>(
    (best, m) => (m.stats.netRevenue > (best?.stats.netRevenue ?? -Infinity) ? m : best),
    null,
  );

  const yoy =
    priorStats.netRevenue > 0
      ? ((yearStats.netRevenue - priorStats.netRevenue) / priorStats.netRevenue) *
        100
      : null;

  // Only the current year looks ahead.
  const forecast =
    year === currentYear ? forecastRevenue(all, await Invoices.listAll()) : null;

  const exportYear = `/api/finance/export?from=${year}-01-01&to=${year}-12-31`;
  const salesReport = `/api/finance/report?year=${year}`;

  return (
    <>
      <Reveal>
        <FinanceHeader
          title="Reports."
          actions={
            <>
              {years.length > 1 ? (
                <div className="flex rounded-full border border-cocoa-700/15 bg-bone-50 p-1">
                  {years.slice(0, 4).map((y) => (
                    <Link
                      key={y}
                      href={y === years[0] ? "/finance/reports" : `/finance/reports?year=${y}`}
                      scroll={false}
                      className={cn(
                        "rounded-full px-3.5 py-1.5 text-xs font-medium tabular-nums transition",
                        y === year
                          ? "bg-cocoa-900 text-cream-50 shadow-soft"
                          : "text-ink-400 hover:text-cocoa-900",
                      )}
                    >
                      {y}
                    </Link>
                  ))}
                </div>
              ) : null}
              {/* Two exports, because they answer different questions.
                  The ledger is for reconciling — every row, nothing
                  added. The sales report is for reading: the year's
                  totals, a line per month, then the rows underneath for
                  anyone who wants to check the working. */}
              <a
                href={exportYear}
                className="inline-flex items-center gap-1.5 rounded-full border border-cocoa-700/20 px-4 py-2 text-xs font-medium text-ink-900 transition hover:border-maroon-700 hover:text-maroon-800"
              >
                Ledger CSV
              </a>
              <a
                href={salesReport}
                className="inline-flex items-center gap-1.5 rounded-full bg-maroon-800 px-4 py-2 text-xs font-medium text-cream-50 shadow-soft transition hover:-translate-y-0.5 hover:bg-maroon-700"
              >
                {year} sales report
              </a>
            </>
          }
        />
      </Reveal>

      {inYear.length === 0 ? (
        <Reveal>
          <EmptyState
            text={`nothing in ${year}`}
            sub="No transactions were recorded in this period."
          />
        </Reveal>
      ) : (
        <>
          <Reveal>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label={`${year} net revenue`}
                value={peso(yearStats.netRevenue)}
                delta={yoy}
                sub={
                  priorStats.count > 0
                    ? `${peso(priorStats.netRevenue)} in ${year - 1}`
                    : "First year on record"
                }
                tone="good"
                Icon={IconLightning}
              />
              <StatCard
                label="Transactions"
                value={yearStats.count.toLocaleString()}
                sub={`${yearStats.counts.verified} verified · ${yearStats.counts.rejected} rejected`}
                Icon={IconCheck}
              />
              <StatCard
                label="Average ticket"
                value={peso(yearStats.averageTicket)}
                sub={`Across ${yearStats.count} payment${yearStats.count === 1 ? "" : "s"}`}
                Icon={IconArrowRight}
              />
              <StatCard
                label="Best month"
                value={bestMonth ? bestMonth.name : "—"}
                sub={
                  bestMonth
                    ? `${peso(bestMonth.stats.netRevenue)} across ${bestMonth.stats.count} payments`
                    : "No activity yet"
                }
                tone="dark"
                Icon={IconClock}
              />
            </div>
          </Reveal>

          <Reveal>
            <Panel className="mt-6" eyebrow={String(year)} title="Revenue by month">
              <RevenueChart buckets={buckets} tickEvery={1} />
            </Panel>
          </Reveal>

          {forecast ? (
            <Reveal>
              <Panel className="mt-6" eyebrow="Prediction · next 3 months" title="Revenue forecast">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-maroon-800 px-3 py-1 font-semibold text-cream-50">
                    <IconSparkle className="h-3.5 w-3.5" /> Predicted from your data
                  </span>
                  <span className="rounded-full border border-cocoa-700/15 px-3 py-1 text-ink-700">
                    Confidence: <span className="font-semibold text-ink-900">{forecast.confidence}</span>
                  </span>
                  <span className="rounded-full border border-cocoa-700/15 px-3 py-1 text-ink-700">
                    Next 3 months: <span className="font-semibold tabular-nums text-ink-900">{peso(forecast.total)}</span>
                  </span>
                </div>

                <ul className="mt-4 grid gap-3 sm:grid-cols-3">
                  {forecast.months.map((m) => (
                    <li key={m.key} className="rounded-2xl border border-cocoa-700/10 bg-bone-50 p-4">
                      <p className="text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-ink-400">{m.label}</p>
                      <p className="mt-1 font-display text-2xl tabular-nums text-ink-900">{peso(m.forecast)}</p>
                      <dl className="mt-2 space-y-0.5 text-xs text-ink-700">
                        <div className="flex justify-between gap-2">
                          <dt>Instalments due</dt>
                          <dd className="tabular-nums">
                            {peso(m.scheduled)}
                            {m.dueCount ? <span className="text-ink-400"> · {m.dueCount}</span> : null}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-2">
                          <dt>Usual pace</dt>
                          <dd className="tabular-nums">{peso(m.trend)}</dd>
                        </div>
                      </dl>
                    </li>
                  ))}
                </ul>

                <div className="mt-4 rounded-2xl border border-maroon-700/15 bg-maroon-50/40 p-4">
                  <p className="inline-flex items-center gap-1.5 text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-maroon-800">
                    <IconSparkle className="h-3.5 w-3.5" /> What the data says
                  </p>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-900">
                    {forecast.insights.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-ink-400">
                  How it is predicted: each month takes the larger of the unpaid instalments falling due
                  (overdue ones count in the first month) and the usual pace of the last six months of
                  collections. It updates every time a payment is recorded.
                </p>
              </Panel>
            </Reveal>
          ) : null}

          {/* ─── The statement table ─────────────────────────────────── */}
          <Reveal>
            <Panel
              className="mt-6"
              eyebrow="Statement"
              title={`Monthly breakdown — ${year}`}
            >
              <div className="overflow-x-auto">
                <table className="w-full min-w-[46rem] text-sm">
                  <thead>
                    <tr className="border-b border-cocoa-700/15 text-left">
                      <Th>Month</Th>
                      <Th className="text-right">Collected</Th>
                      <Th className="text-right">Net revenue</Th>
                      <Th className="text-right">Txns</Th>
                      <Th className="text-right">Average ticket</Th>
                      <Th />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-cocoa-700/8">
                    {months.map((m) => (
                      <tr
                        key={m.idx}
                        className={cn(
                          "transition-colors hover:bg-bone-100/60",
                          bestMonth?.idx === m.idx && "bg-maroon-50/40",
                        )}
                      >
                        <Td>
                          <span className="font-medium text-ink-900">{m.name}</span>
                          {bestMonth?.idx === m.idx ? (
                            <span className="ml-2 rounded-full bg-maroon-800 px-2 py-0.5 text-[0.7rem] font-bold uppercase tracking-[0.08em] text-cream-50">
                              Best
                            </span>
                          ) : null}
                        </Td>
                        <Td className="text-right tabular-nums text-ink-900">
                          {peso(m.stats.verifiedRevenue)}
                        </Td>
                        <Td className="text-right">
                          <span className="font-display text-base tabular-nums text-ink-900">
                            {peso(m.stats.netRevenue)}
                          </span>
                        </Td>
                        <Td className="text-right tabular-nums text-ink-400">
                          {m.stats.count}
                        </Td>
                        <Td className="text-right tabular-nums text-ink-400">
                          {peso(m.stats.averageTicket)}
                        </Td>
                        <Td className="text-right">
                          <Link
                            href={`/finance/transactions?from=${year}-${String(m.idx + 1).padStart(2, "0")}-01&to=${monthEnd(year, m.idx)}`}
                            className="whitespace-nowrap text-[0.7rem] font-semibold uppercase tracking-[0.08em] text-maroon-800 hover:underline"
                          >
                            Open
                          </Link>
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-cocoa-700/20 bg-bone-100/60">
                      <Td>
                        <span className="font-display text-base text-ink-900">
                          {year} total
                        </span>
                      </Td>
                      <Td className="text-right tabular-nums text-ink-900">
                        {peso(yearStats.verifiedRevenue)}
                      </Td>
                      <Td className="text-right">
                        <span className="font-display text-lg tabular-nums text-maroon-800">
                          {peso(yearStats.netRevenue)}
                        </span>
                      </Td>
                      <Td className="text-right tabular-nums text-ink-400">
                        {yearStats.count}
                      </Td>
                      <Td className="text-right tabular-nums text-ink-400">
                        {peso(yearStats.averageTicket)}
                      </Td>
                      <Td />
                    </tr>
                  </tfoot>
                </table>
              </div>

            </Panel>
          </Reveal>

          {/* ─── Year breakdowns ─────────────────────────────────────── */}
          <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-3">
            <Reveal>
              <Panel eyebrow="Rails" title={`Method mix — ${year}`}>
                <ShareBars
                  slices={methodMix(inYear)}
                  barFor={(s) => methodMeta[s.key]?.bar ?? "bg-cocoa-400"}
                />
              </Panel>
            </Reveal>
            <Reveal>
              <Panel eyebrow="Business lines" title={`Source mix — ${year}`}>
                <ShareBars
                  slices={sourceMix(inYear)}
                  barFor={(s) =>
                    sourceMeta[s.key as keyof typeof sourceMeta]?.bar ??
                    "bg-cocoa-400"
                  }
                />
              </Panel>
            </Reveal>
            <Reveal>
              <Panel eyebrow="Products" title={`Top earners — ${year}`}>
                <ShareBars slices={topLineItems(inYear, 5)} />
              </Panel>
            </Reveal>
          </div>
        </>
      )}
    </>
  );
}

/** Last day of a month as yyyy-mm-dd — day 0 of the next month. */
function monthEnd(year: number, monthIdx: number): string {
  const d = new Date(year, monthIdx + 1, 0);
  return `${year}-${String(monthIdx + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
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
        "px-3 py-3 text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-ink-400",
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
  return <td className={cn("px-3 py-3", className)}>{children}</td>;
}
