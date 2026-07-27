import type { Metadata } from "next";
import Link from "next/link";
import { Payments } from "@/lib/db/store";
import { Reveal } from "@/components/ui/Reveal";
import { RevenueChart } from "@/components/finance/RevenueChart";
import {
  FinanceHeader,
  Panel,
  StatCard,
  StatusChip,
  MethodChip,
  ShareBars,
  EmptyState,
} from "@/components/finance/FinanceUI";
import {
  summarize,
  withinDays,
  previousWindow,
  pctChange,
  dailyBuckets,
  monthlyBuckets,
  methodMix,
  sourceMix,
  topLineItems,
  topPayers,
  peso,
  formatDuration,
  formatDateTime,
  ageMs,
  methodMeta,
  sourceMeta,
  txSource,
} from "@/lib/finance";
import { cn } from "@/lib/utils";
import {
  IconLightning,
  IconClock,
  IconCheck,
  IconStar,
  IconArrowRight,
} from "@/components/icons/Icon";

export const metadata: Metadata = { title: "Finance · Overview" };
export const dynamic = "force-dynamic";

const RANGES = [
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
  { days: 365, label: "12 months" },
] as const;

export default async function FinanceOverviewPage({
  searchParams,
}: {
  searchParams: { range?: string };
}) {
  const all = await Payments.listAll();

  const rangeDays =
    RANGES.find((r) => String(r.days) === searchParams.range)?.days ?? 30;

  const window = withinDays(all, rangeDays);
  const prior = previousWindow(all, rangeDays);

  const now = summarize(window);
  const before = summarize(prior);
  const lifetime = summarize(all);

  const revenueDelta = pctChange(now.netRevenue, before.netRevenue);
  const countDelta = pctChange(now.count, before.count);

  // Short ranges read best day-by-day; a year only makes sense monthly.
  const buckets =
    rangeDays <= 90 ? dailyBuckets(window, rangeDays) : monthlyBuckets(all, 12);

  const pending = all
    .filter((p) => p.status === "pending")
    .sort(
      (a, b) =>
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
    );

  // Anything undecided for more than two days is the thing to chase.
  const stale = pending.filter((p) => ageMs(p) > 2 * 86_400_000);
  const recent = all.slice(0, 6);

  return (
    <>
      <Reveal>
        <FinanceHeader
          script="the books,"
          title="Finance."
          blurb="Every GCash and Maya peso that moved through MCPS — what cleared, what's waiting on you, and where it came from."
          actions={
            <>
              <div className="flex rounded-full border border-cocoa-700/15 bg-bone-50 p-1">
                {RANGES.map((r) => {
                  const active = r.days === rangeDays;
                  return (
                    <Link
                      key={r.days}
                      href={r.days === 30 ? "/finance" : `/finance?range=${r.days}`}
                      scroll={false}
                      className={cn(
                        "rounded-full px-3.5 py-1.5 text-xs font-medium transition",
                        active
                          ? "bg-cocoa-900 text-cream-50 shadow-soft"
                          : "text-ink-400 hover:text-cocoa-900",
                      )}
                    >
                      {r.label}
                    </Link>
                  );
                })}
              </div>
              <Link
                href="/finance/reconcile"
                className="inline-flex items-center gap-1.5 rounded-full bg-maroon-800 px-4 py-2 text-xs font-medium text-cream-50 shadow-soft transition hover:-translate-y-0.5 hover:bg-maroon-700"
              >
                <IconCheck className="h-3.5 w-3.5" />
                Reconcile {pending.length > 0 ? `(${pending.length})` : ""}
              </Link>
            </>
          }
        />
      </Reveal>

      {/* Aging backlog is the only thing worth interrupting for. */}
      {stale.length > 0 ? (
        <Reveal>
          <Link
            href="/finance/reconcile"
            className="mb-6 flex flex-wrap items-center gap-3 rounded-3xl border border-gold-500/40 bg-gold-500/10 p-5 transition hover:border-gold-500/70"
          >
            <IconClock className="h-5 w-5 shrink-0 text-cocoa-700" />
            <div className="min-w-0 flex-1">
              <p className="font-display text-base text-ink-900">
                {stale.length} payment{stale.length === 1 ? " has" : "s have"} been
                waiting more than 2 days.
              </p>
              <p className="text-xs text-cocoa-700">
                {lifetime.oldestPending ? (
                  <>
                    Oldest: {formatDuration(ageMs(lifetime.oldestPending))} —{" "}
                    {lifetime.oldestPending.payer_name ?? "Guest"},{" "}
                    {peso(lifetime.oldestPending.amount)}.{" "}
                  </>
                ) : null}
                Customers stay locked out until you decide.
              </p>
            </div>
            <IconArrowRight className="h-4 w-4 shrink-0 text-cocoa-700" />
          </Link>
        </Reveal>
      ) : null}

      {/* ─── KPIs ───────────────────────────────────────────────────── */}
      <Reveal>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label={`Net revenue · ${rangeDays === 365 ? "12 mo" : `${rangeDays}d`}`}
            value={peso(now.netRevenue)}
            delta={revenueDelta}
            sub={`${peso(lifetime.netRevenue)} all-time`}
            tone="good"
            Icon={IconLightning}
          />
          <StatCard
            label="Awaiting verification"
            value={peso(lifetime.pendingTotal)}
            sub={`${lifetime.counts.pending} transaction${lifetime.counts.pending === 1 ? "" : "s"} in the queue`}
            tone={lifetime.counts.pending > 0 ? "warn" : "plain"}
            Icon={IconClock}
          />
          <StatCard
            label="Verification rate"
            value={`${(now.verificationRate * 100).toFixed(0)}%`}
            sub={
              now.averageDecisionMs !== null
                ? `${formatDuration(now.averageDecisionMs)} average decision time`
                : "No decisions in this window"
            }
            Icon={IconCheck}
          />
          <StatCard
            label="Average ticket"
            value={peso(now.averageTicket)}
            delta={countDelta}
            sub={`${now.count} submission${now.count === 1 ? "" : "s"} this period`}
            tone="dark"
            Icon={IconStar}
          />
        </div>
      </Reveal>

      {/* ─── Trend ──────────────────────────────────────────────────── */}
      <Reveal>
        <Panel
          className="mt-6"
          eyebrow={rangeDays <= 90 ? "Daily" : "Monthly"}
          title={
            rangeDays <= 90
              ? `Revenue — last ${rangeDays} days`
              : "Revenue — last 12 months"
          }
          href="/finance/reports"
          hrefLabel="Reports"
        >
          <RevenueChart buckets={buckets} />
        </Panel>
      </Reveal>

      {/* ─── Breakdowns ─────────────────────────────────────────────── */}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Reveal>
          <Panel
            eyebrow="Payment rails"
            title="GCash vs Maya"
            href="/finance/transactions"
            hrefLabel="Ledger"
          >
            <ShareBars
              slices={methodMix(window)}
              barFor={(s) => methodMeta[s.key]?.bar ?? "bg-cocoa-400"}
            />
          </Panel>
        </Reveal>

        <Reveal>
          <Panel eyebrow="Where it came from" title="Revenue by line of business">
            <ShareBars
              slices={sourceMix(window)}
              barFor={(s) =>
                sourceMeta[s.key as keyof typeof sourceMeta]?.bar ?? "bg-cocoa-400"
              }
            />
          </Panel>
        </Reveal>

        <Reveal>
          <Panel eyebrow="Best sellers" title="Top earning line items">
            <ShareBars slices={topLineItems(window)} />
          </Panel>
        </Reveal>

        <Reveal>
          <Panel eyebrow="Accounts" title="Highest-value payers">
            <ShareBars slices={topPayers(window)} />
          </Panel>
        </Reveal>
      </div>

      {/* ─── Recent activity ────────────────────────────────────────── */}
      <Reveal>
        <Panel
          className="mt-6"
          eyebrow="Live feed"
          title="Latest transactions"
          href="/finance/transactions"
          hrefLabel="Full ledger"
        >
          {recent.length === 0 ? (
            <EmptyState
              text="no money yet"
              sub="Transactions appear here the moment a customer submits a GCash or Maya reference."
            />
          ) : (
            <ul className="divide-y divide-cocoa-700/8">
              {recent.map((p) => (
                <li key={p.id}>
                  <Link
                    href={`/finance/transactions/${p.id}`}
                    className="group flex flex-wrap items-center gap-3 py-3 transition hover:bg-bone-100/50"
                  >
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <MethodChip method={p.method} />
                        <span className="font-mono text-[0.7rem] text-ink-400">
                          {p.reference}
                        </span>
                        <span className="text-[0.6rem] uppercase tracking-[0.18em] text-ink-400">
                          {sourceMeta[txSource(p)].label}
                        </span>
                      </div>
                      <p className="truncate text-sm font-medium text-ink-900">
                        {p.description ?? "Payment"}
                      </p>
                      <p className="truncate text-xs text-ink-400">
                        {p.payer_name ?? "Guest"} · {formatDateTime(p.created_at)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <span className="font-display text-lg text-ink-900 tabular-nums">
                        {peso(p.amount)}
                      </span>
                      <StatusChip status={p.status} />
                      <IconArrowRight className="h-4 w-4 text-ink-400 transition group-hover:translate-x-0.5 group-hover:text-maroon-800" />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </Reveal>
    </>
  );
}
