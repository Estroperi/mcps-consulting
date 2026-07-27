import type { Metadata } from "next";
import Link from "next/link";
import { Payments, Bookings } from "@/lib/db/store";
import { courses } from "@/data/courses";
import { SESSION_OPTIONS } from "@/lib/pricing";
import { Reveal } from "@/components/ui/Reveal";
import { ReconcileRow } from "@/components/finance/ReconcileRow";
import {
  FinanceHeader,
  StatusChip,
  MethodChip,
  EmptyState,
  StatCard,
} from "@/components/finance/FinanceUI";
import {
  peso,
  formatDateTime,
  formatDuration,
  ageMs,
  sourceMeta,
  txSource,
  methodLabel,
  summarize,
} from "@/lib/finance";
import { cn } from "@/lib/utils";
import {
  IconCheck,
  IconClock,
  IconClose,
  IconArrowRight,
  IconLightning,
} from "@/components/icons/Icon";
import type { Payment } from "@/lib/db/store";

export const metadata: Metadata = { title: "Finance · Reconcile" };
export const dynamic = "force-dynamic";

/**
 * What the customer *should* have paid, from the catalog — never from
 * the submitted amount. A mismatch is the single most common reason a
 * GCash reference doesn't reconcile, so we surface it before the
 * accountant has to go looking.
 */
function expectedAmount(p: Payment): number | null {
  if (p.course_id) {
    const c = courses.find((x) => x.id === p.course_id);
    return c?.price ?? null;
  }
  const session = SESSION_OPTIONS.find((s) =>
    p.description?.toLowerCase().includes(s.label.toLowerCase()),
  );
  return session?.price ?? null;
}

export default async function ReconcilePage() {
  const [all, bookings] = await Promise.all([
    Payments.listAll(),
    Bookings.listAll(),
  ]);

  // Oldest first: the queue is FIFO because the customer who has waited
  // longest is the one closest to giving up.
  const pending = all
    .filter((p) => p.status === "pending")
    .sort(
      (a, b) =>
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
    );

  const stats = summarize(pending);

  // Decisions made in the last 7 days, for the "recently cleared" tail.
  const weekAgo = Date.now() - 7 * 86_400_000;
  const recentlyCleared = all
    .filter(
      (p) =>
        p.status !== "pending" &&
        p.reviewed_at &&
        new Date(p.reviewed_at).getTime() >= weekAgo,
    )
    .sort(
      (a, b) =>
        new Date(b.reviewed_at!).getTime() - new Date(a.reviewed_at!).getTime(),
    )
    .slice(0, 8);

  const referenceCounts = new Map<string, number>();
  for (const p of all) {
    referenceCounts.set(p.reference, (referenceCounts.get(p.reference) ?? 0) + 1);
  }

  return (
    <>
      <Reveal>
        <FinanceHeader
          script="clear the desk,"
          title="Reconcile."
          blurb="Match each GCash and Maya reference against your statement, then verify or reject. Oldest first — the customer who's waited longest is at the top."
          actions={
            <Link
              href="/finance/transactions?status=pending"
              className="inline-flex items-center gap-1.5 rounded-full border border-cocoa-700/20 px-4 py-2 text-xs font-medium text-cocoa-700 transition hover:border-cocoa-900 hover:text-cocoa-900"
            >
              View as ledger
              <IconArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        />
      </Reveal>

      <Reveal>
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard
            label="In the queue"
            value={String(pending.length)}
            sub={`${peso(stats.pendingTotal)} of value held up`}
            tone={pending.length > 0 ? "warn" : "plain"}
            Icon={IconClock}
          />
          <StatCard
            label="Oldest submission"
            value={
              stats.oldestPending ? formatDuration(ageMs(stats.oldestPending)) : "—"
            }
            sub={
              stats.oldestPending
                ? `${stats.oldestPending.payer_name ?? "Guest"} · ${peso(stats.oldestPending.amount)}`
                : "Queue is clear"
            }
            Icon={IconLightning}
          />
          <StatCard
            label="Cleared this week"
            value={String(recentlyCleared.length)}
            sub="Decisions you've already made"
            tone="dark"
            Icon={IconCheck}
          />
        </div>
      </Reveal>

      {/* ─── The queue ──────────────────────────────────────────────── */}
      <Reveal>
        <h2 className="mt-10 font-display text-xl text-ink-900">
          To verify · {pending.length}
        </h2>
      </Reveal>

      <div className="mt-4 space-y-4">
        {pending.length === 0 ? (
          <Reveal>
            <EmptyState
              text="inbox zero"
              sub="Every payment has a decision. New GCash and Maya submissions land here automatically."
            />
          </Reveal>
        ) : (
          pending.map((p) => {
            const expected = expectedAmount(p);
            const mismatch = expected !== null && expected !== p.amount;
            const age = ageMs(p);
            const isStale = age > 2 * 86_400_000;
            const booking = p.booking_id
              ? bookings.find((b) => b.id === p.booking_id)
              : undefined;
            const duplicate = (referenceCounts.get(p.reference) ?? 0) > 1;

            return (
              <ReconcileRow key={p.id} payment={p}>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <MethodChip method={p.method} />
                      <span className="text-[0.6rem] font-semibold uppercase tracking-[0.18em] text-ink-400">
                        {sourceMeta[txSource(p)].label}
                      </span>
                      {isStale ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-gold-500/20 px-2.5 py-0.5 text-[0.58rem] font-bold uppercase tracking-[0.16em] text-cocoa-900">
                          <IconClock className="h-3 w-3" />
                          {formatDuration(age)} waiting
                        </span>
                      ) : null}
                    </div>

                    <h3 className="mt-2 font-display text-lg text-ink-900">
                      {p.description ?? "Payment"}
                    </h3>
                    <p className="text-sm text-ink-400">
                      {p.payer_name ?? "Guest"}
                      {p.payer_email ? ` · ${p.payer_email}` : ""}
                    </p>
                    <p className="mt-0.5 text-[0.65rem] uppercase tracking-[0.18em] text-ink-400">
                      Submitted {formatDateTime(p.created_at)}
                    </p>
                  </div>

                  <div className="shrink-0 text-right">
                    <p className="text-[0.58rem] font-semibold uppercase tracking-[0.2em] text-ink-400">
                      Check this reference
                    </p>
                    <p className="font-mono text-lg font-semibold text-ink-900">
                      {p.reference}
                    </p>
                    <p className="mt-1 font-display text-2xl text-ink-900 tabular-nums">
                      {peso(p.amount)}
                    </p>
                    <p className="text-[0.62rem] uppercase tracking-[0.16em] text-ink-400">
                      via {methodLabel(p.method)}
                    </p>
                  </div>
                </div>

                {/* Automated checks — what we can tell the accountant before they look. */}
                <div className="mt-4 flex flex-wrap gap-2">
                  {expected !== null ? (
                    <Check
                      ok={!mismatch}
                      label={
                        mismatch
                          ? `Amount is off by ${peso(Math.abs(expected - p.amount))} — list price is ${peso(expected)}`
                          : `Amount matches the ${peso(expected)} list price`
                      }
                    />
                  ) : (
                    <Check
                      ok
                      neutral
                      label="No catalog price to compare against"
                    />
                  )}
                  <Check
                    ok={!duplicate}
                    label={
                      duplicate
                        ? "This reference appears on another transaction"
                        : "Reference is unique in the ledger"
                    }
                  />
                  <Check
                    ok={Boolean(p.user_id)}
                    neutral={!p.user_id}
                    label={
                      p.user_id
                        ? "Paid from a registered account"
                        : "Guest checkout — no linked account"
                    }
                  />
                  {booking ? (
                    <Check
                      ok
                      neutral
                      label={`Session on ${formatDateTime(booking.scheduled_at)}`}
                    />
                  ) : null}
                </div>

                <Link
                  href={`/finance/transactions/${p.id}`}
                  className="mt-3 inline-flex items-center gap-1 text-[0.62rem] font-semibold uppercase tracking-[0.2em] text-maroon-800 transition hover:gap-2"
                >
                  Full transaction record
                  <IconArrowRight className="h-3 w-3" />
                </Link>
              </ReconcileRow>
            );
          })
        )}
      </div>

      {/* ─── Recently cleared ───────────────────────────────────────── */}
      {recentlyCleared.length > 0 ? (
        <Reveal>
          <h2 className="mt-12 font-display text-xl text-ink-900">
            Cleared this week · {recentlyCleared.length}
          </h2>
          <ul className="mt-4 divide-y divide-cocoa-700/8 rounded-3xl border border-cocoa-700/10 bg-bone-50 px-5 shadow-soft">
            {recentlyCleared.map((p) => (
              <li key={p.id}>
                <Link
                  href={`/finance/transactions/${p.id}`}
                  className="group flex flex-wrap items-center gap-3 py-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink-900">
                      {p.description ?? "Payment"}
                    </p>
                    <p className="truncate text-xs text-ink-400">
                      {p.payer_name ?? "Guest"} · decided{" "}
                      {p.reviewed_at ? formatDateTime(p.reviewed_at) : "—"}
                      {p.reviewed_by ? ` by ${p.reviewed_by}` : ""}
                    </p>
                  </div>
                  <span className="font-display text-base text-ink-900 tabular-nums">
                    {peso(p.amount)}
                  </span>
                  <StatusChip status={p.status} />
                  <IconArrowRight className="h-3.5 w-3.5 text-ink-400 transition group-hover:translate-x-0.5 group-hover:text-maroon-800" />
                </Link>
              </li>
            ))}
          </ul>
        </Reveal>
      ) : null}
    </>
  );
}

function Check({
  ok,
  neutral,
  label,
}: {
  ok: boolean;
  neutral?: boolean;
  label: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[0.65rem] font-medium",
        neutral
          ? "bg-bone-100 text-ink-400"
          : ok
            ? "bg-maroon-50 text-maroon-800"
            : "bg-gold-500/20 text-cocoa-900",
      )}
    >
      {neutral ? (
        <span className="h-1.5 w-1.5 rounded-full bg-cocoa-400" />
      ) : ok ? (
        <IconCheck className="h-3.5 w-3.5" />
      ) : (
        <IconClose className="h-3.5 w-3.5" />
      )}
      {label}
    </span>
  );
}
