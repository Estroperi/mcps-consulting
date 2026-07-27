import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Audit } from "@/lib/db/store";
import { Reveal } from "@/components/ui/Reveal";
import { AuditFilters } from "@/components/finance/AuditFilters";
import {
  FinanceHeader,
  StatCard,
  EmptyState,
} from "@/components/finance/FinanceUI";
import {
  parseAuditFilters,
  filterAudit,
  auditMeta,
  peso,
  formatDateTime,
} from "@/lib/finance";
import { cn } from "@/lib/utils";
import {
  IconClock,
  IconLightning,
  IconShield,
  IconArrowRight,
} from "@/components/icons/Icon";

export const metadata: Metadata = { title: "Finance · Activity Log" };
export const dynamic = "force-dynamic";

const PER_PAGE = 60;

/**
 * The audit log.
 *
 * Payments clear themselves at checkout, so nothing gates the money —
 * this log is the control that replaces the gate. It records what
 * happened, who did it, and when, and it is append-only: no screen in
 * the app edits or deletes an entry.
 */
export default async function ActivityLogPage({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const all = await Audit.list();
  const filters = parseAuditFilters(searchParams);
  const rows = filterAudit(all, filters);

  const pageParam = Number(
    Array.isArray(searchParams.page) ? searchParams.page[0] : searchParams.page,
  );
  const pageCount = Math.max(1, Math.ceil(rows.length / PER_PAGE));
  const page = Math.min(
    Math.max(Number.isFinite(pageParam) ? pageParam : 1, 1),
    pageCount,
  );
  const slice = rows.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  const today = new Date().toDateString();
  const todayCount = all.filter(
    (e) => new Date(e.at).toDateString() === today,
  ).length;
  const humanActions = all.filter((e) => e.actor_role !== "system").length;

  // Group by calendar day — a log reads better as a diary than a table.
  const groups = new Map<string, { label: string; rows: typeof slice }>();
  for (const e of slice) {
    const d = new Date(e.at);
    const key = d.toDateString();
    const g = groups.get(key) ?? {
      label: d.toLocaleDateString("en-PH", {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
      }),
      rows: [],
    };
    g.rows.push(e);
    groups.set(key, g);
  }

  return (
    <>
      <Reveal>
        <FinanceHeader
          script="the paper trail,"
          title="Activity Log."
          blurb="Every payment recorded, refund issued, note written, contract attached, and export taken — with the name attached. Append-only; nothing here can be edited or removed."
        />
      </Reveal>

      <Reveal>
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard
            label="Events on record"
            value={all.length.toLocaleString()}
            sub="Since the ledger opened"
            Icon={IconShield}
          />
          <StatCard
            label="Logged today"
            value={String(todayCount)}
            sub="Across all finance activity"
            Icon={IconClock}
          />
          <StatCard
            label="Human actions"
            value={String(humanActions)}
            sub={`${all.length - humanActions} automatic`}
            tone="dark"
            Icon={IconLightning}
          />
        </div>
      </Reveal>

      <Reveal>
        <div className="mt-6">
          <Suspense
            fallback={
              <div className="h-32 animate-pulse rounded-3xl border border-cocoa-700/10 bg-bone-50" />
            }
          >
            <AuditFilters
              filters={filters}
              resultCount={rows.length}
              totalCount={all.length}
            />
          </Suspense>
        </div>
      </Reveal>

      {slice.length === 0 ? (
        <Reveal>
          <div className="mt-6">
            <EmptyState
              text="nothing logged here"
              sub="Try a different action type or widen the date range."
            />
          </div>
        </Reveal>
      ) : (
        [...groups.entries()].map(([key, group]) => (
          <Reveal key={key}>
            <section className="mt-8">
              <h2 className="mb-3 font-display text-lg text-ink-900">
                {group.label}
              </h2>

              <ol className="relative space-y-5 border-l border-cocoa-700/15 pl-6">
                {group.rows.map((e) => {
                  const meta = auditMeta[e.action];
                  const href =
                    e.entity_kind === "payment" && e.entity_id
                      ? `/finance/transactions/${e.entity_id}`
                      : e.entity_kind === "lead" && e.entity_id
                        ? `/finance/project-leads/${e.entity_id}`
                        : e.meta?.lead_id
                          ? `/finance/project-leads/${e.meta.lead_id}`
                          : null;

                  const body = (
                    <>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-0.5 text-[0.55rem] font-bold uppercase tracking-[0.16em] ring-1",
                            meta.chip,
                          )}
                        >
                          {meta.label}
                        </span>
                        <span className="text-[0.62rem] uppercase tracking-[0.16em] text-ink-400">
                          {formatDateTime(e.at)}
                        </span>
                        {e.amount !== undefined ? (
                          <span
                            className={cn(
                              "text-xs font-semibold tabular-nums",
                              e.amount < 0 ? "text-cocoa-700" : "text-maroon-800",
                            )}
                          >
                            {e.amount < 0 ? "−" : "+"}
                            {peso(Math.abs(e.amount))}
                          </span>
                        ) : null}
                      </div>

                      <p className="mt-1 text-sm text-ink-900">{e.summary}</p>

                      <p className="mt-0.5 text-xs text-ink-400">
                        by{" "}
                        <span className="font-medium text-ink-900">
                          {e.actor_name}
                        </span>
                        {e.actor_role ? ` · ${e.actor_role}` : ""}
                        {e.actor_email ? ` · ${e.actor_email}` : ""}
                      </p>

                      {e.meta && Object.keys(e.meta).length > 0 ? (
                        <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                          {Object.entries(e.meta)
                            .filter(([, v]) => v)
                            .map(([k, v]) => (
                              <div key={k} className="flex items-baseline gap-1.5">
                                <dt className="text-[0.55rem] uppercase tracking-[0.16em] text-ink-400">
                                  {k.replace(/_/g, " ")}
                                </dt>
                                <dd className="max-w-[22rem] truncate font-mono text-[0.68rem] text-cocoa-700">
                                  {v}
                                </dd>
                              </div>
                            ))}
                        </dl>
                      ) : null}
                    </>
                  );

                  return (
                    <li key={e.id} className="relative">
                      <span
                        className={cn(
                          "absolute -left-[1.87rem] top-1.5 h-3 w-3 rounded-full ring-4 ring-sand-50",
                          meta.dot,
                        )}
                      />
                      {href ? (
                        <Link
                          href={href}
                          className="group block rounded-2xl px-3 py-2 -mx-3 transition hover:bg-bone-50"
                        >
                          {body}
                          <span className="mt-1 inline-flex items-center gap-1 text-[0.6rem] font-semibold uppercase tracking-[0.18em] text-maroon-800 opacity-0 transition group-hover:opacity-100">
                            Open record
                            <IconArrowRight className="h-3 w-3" />
                          </span>
                        </Link>
                      ) : (
                        <div className="px-3 py-2 -mx-3">{body}</div>
                      )}
                    </li>
                  );
                })}
              </ol>
            </section>
          </Reveal>
        ))
      )}

      {pageCount > 1 ? (
        <Reveal>
          <nav
            aria-label="Log pages"
            className="mt-8 flex flex-wrap items-center justify-between gap-3"
          >
            <p className="text-xs text-ink-400 tabular-nums">
              Showing {(page - 1) * PER_PAGE + 1}–
              {Math.min(page * PER_PAGE, rows.length)} of{" "}
              {rows.length.toLocaleString()} events
            </p>
            <div className="flex items-center gap-1.5">
              {page > 1 ? (
                <PageLink page={page - 1} params={searchParams}>
                  Newer
                </PageLink>
              ) : null}
              {page < pageCount ? (
                <PageLink page={page + 1} params={searchParams}>
                  Older
                </PageLink>
              ) : null}
            </div>
          </nav>
        </Reveal>
      ) : null}
    </>
  );
}

function PageLink({
  page,
  params,
  children,
}: {
  page: number;
  params: Record<string, string | string[] | undefined>;
  children: React.ReactNode;
}) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (k === "page") continue;
    const value = Array.isArray(v) ? v[0] : v;
    if (value) sp.set(k, value);
  }
  if (page > 1) sp.set("page", String(page));

  return (
    <Link
      href={`/finance/activity${sp.toString() ? `?${sp.toString()}` : ""}`}
      className="rounded-full border border-cocoa-700/15 px-4 py-1.5 text-xs font-medium text-ink-900 transition hover:border-maroon-700/40 hover:text-maroon-800"
    >
      {children}
    </Link>
  );
}
