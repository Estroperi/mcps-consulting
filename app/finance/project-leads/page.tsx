import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ProjectLeads, Invoices, Payments, docLabel } from "@/lib/db/store";
import { Reveal } from "@/components/ui/Reveal";
import { LeadFilters } from "@/components/finance/LeadFilters";
import {
  FinanceHeader,
  StatCard,
  EmptyState,
} from "@/components/finance/FinanceUI";
import {
  parseLeadFilters,
  filterLeads,
  docLabelMeta,
  formatDateShort,
  summarizeBilling,
  peso,
} from "@/lib/finance";
import { cn } from "@/lib/utils";
import {
  IconBriefcase,
  IconArrowRight,
  IconMail,
  IconPlus,
  IconCheck,
  IconClose,
} from "@/components/icons/Icon";

export const metadata: Metadata = { title: "Finance · Project Leads" };
export const dynamic = "force-dynamic";

const statusStyles: Record<string, string> = {
  active: "bg-maroon-50 text-maroon-800",
  draft: "bg-gold-500/15 text-cocoa-900",
  archived: "bg-bone-100 text-ink-400",
};

/**
 * Project leads from finance's angle.
 *
 * Same engagements the admin console runs, surfaced here because the
 * contract is what an invoice is raised against. The list leads with
 * whether a contract is on file — that's the question finance actually
 * opens this page to answer.
 */
export default async function FinanceProjectLeadsPage({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const [all, allInvoices, allPayments] = await Promise.all([
    ProjectLeads.list(),
    Invoices.listAll(),
    Payments.listAll(),
  ]);
  const filters = parseLeadFilters(searchParams);
  const leads = filterLeads(all, filters);

  // Billing position per lead, so the list answers "who owes us?"
  // without opening each engagement. Netted against payments received,
  // so a lead that's paid its downpayment doesn't read as owing the
  // whole engagement.
  const billingByLead = new Map(
    all.map((l) => [
      l.id,
      summarizeBilling(
        allInvoices.filter((i) => i.lead_id === l.id),
        allPayments,
      ),
    ]),
  );

  const withContract = all.filter((l) =>
    l.docs.some((d) => docLabel(d) === "contract"),
  ).length;
  const totalDocs = all.reduce((a, l) => a + l.docs.length, 0);

  return (
    <>
      <Reveal>
        <FinanceHeader
          script="the engagements,"
          title="Project Leads."
          blurb="Every active engagement and the paperwork behind it. Attach the signed contract here so the invoice always has something to point at."
          actions={
            <Link
              href="/finance/project-leads/new"
              className="inline-flex items-center gap-1.5 rounded-full bg-maroon-800 px-4 py-2 text-xs font-medium text-cream-50 shadow-soft transition hover:-translate-y-0.5 hover:bg-maroon-700"
            >
              <IconPlus className="h-3.5 w-3.5" />
              New project lead
            </Link>
          }
        />
      </Reveal>

      <Reveal>
        <div className="mb-6 grid gap-4 sm:grid-cols-3">
          <StatCard
            label="Engagements"
            value={String(all.length)}
            sub={`${all.filter((l) => l.status === "active").length} active right now`}
            Icon={IconBriefcase}
          />
          <StatCard
            label="Contracts on file"
            value={`${withContract}/${all.length}`}
            sub={
              withContract === all.length
                ? "Every lead has a contract attached"
                : `${all.length - withContract} still missing a contract`
            }
            tone={withContract === all.length ? "good" : "warn"}
            Icon={IconCheck}
          />
          <StatCard
            label="Documents shared"
            value={String(totalDocs)}
            sub="Across all engagements"
            tone="dark"
            Icon={IconMail}
          />
        </div>
      </Reveal>

      <Reveal>
        <Suspense
          fallback={
            <div className="h-32 animate-pulse rounded-3xl border border-cocoa-700/10 bg-bone-50" />
          }
        >
          <LeadFilters
            filters={filters}
            resultCount={leads.length}
            totalCount={all.length}
          />
        </Suspense>
      </Reveal>

      <div className="mt-6 space-y-3">
        {leads.length === 0 ? (
          <Reveal>
            <EmptyState
              text="nothing matches"
              sub="Try a different search term, or reset the filters."
            />
          </Reveal>
        ) : (
          leads.map((lead) => {
            const contract = lead.docs.find((d) => docLabel(d) === "contract");
            const billing = billingByLead.get(lead.id);
            return (
              <Reveal key={lead.id}>
                <Link
                  href={`/finance/project-leads/${lead.id}`}
                  className="group block rounded-3xl border border-cocoa-700/10 bg-bone-50 p-6 shadow-soft transition hover:-translate-y-0.5 hover:shadow-warm-glow"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-0.5 text-[0.58rem] font-bold uppercase tracking-[0.18em]",
                            statusStyles[lead.status],
                          )}
                        >
                          {lead.status}
                        </span>
                        <span className="text-[0.62rem] uppercase tracking-[0.18em] text-ink-400">
                          Owner · {lead.owner}
                        </span>
                        <span className="text-[0.62rem] uppercase tracking-[0.18em] text-ink-400">
                          Started {formatDateShort(lead.startedAt)}
                        </span>
                      </div>

                      <h2 className="mt-2 font-display text-xl text-ink-900">
                        {lead.title}
                      </h2>
                      <p className="mt-1.5 max-w-3xl text-sm text-ink-400">
                        {lead.summary}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-ink-400">
                        <span className="inline-flex items-center gap-1.5">
                          <IconMail className="h-3.5 w-3.5" />
                          {lead.customerName} · {lead.organization}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <IconBriefcase className="h-3.5 w-3.5" />
                          {lead.docs.length} document
                          {lead.docs.length === 1 ? "" : "s"}
                        </span>
                      </div>

                      {/* The headline fact for finance. */}
                      <p
                        className={cn(
                          "mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[0.65rem] font-medium",
                          contract
                            ? "bg-maroon-50 text-maroon-800"
                            : "bg-gold-500/20 text-cocoa-900",
                        )}
                      >
                        {contract ? (
                          <>
                            <IconCheck className="h-3.5 w-3.5" />
                            Contract on file · {contract.name} (
                            {formatDateShort(contract.uploadedAt)})
                          </>
                        ) : (
                          <>
                            <IconClose className="h-3.5 w-3.5" />
                            No contract attached — open to upload one
                          </>
                        )}
                      </p>

                      {lead.docs.length > 0 ? (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {[
                            ...new Set(lead.docs.map((d) => docLabel(d))),
                          ].map((l) => (
                            <span
                              key={l}
                              className={cn(
                                "rounded-full px-2 py-0.5 text-[0.55rem] font-bold uppercase tracking-[0.16em]",
                                docLabelMeta[l]?.chip ?? docLabelMeta.other!.chip,
                              )}
                            >
                              {docLabelMeta[l]?.label ?? l}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </div>

                    <div className="shrink-0 text-right">
                      {billing && billing.count > 0 ? (
                        <>
                          <p className="text-[0.58rem] font-semibold uppercase tracking-[0.2em] text-ink-400">
                            {billing.outstanding > 0 ? "Outstanding" : "Billed"}
                          </p>
                          <p
                            className={cn(
                              "font-display text-xl tabular-nums",
                              billing.overdue > 0
                                ? "text-cocoa-900"
                                : "text-ink-900",
                            )}
                          >
                            {peso(
                              billing.outstanding > 0
                                ? billing.outstanding
                                : billing.collected,
                            )}
                          </p>
                          <p className="text-[0.6rem] text-ink-400">
                            {billing.count} invoice
                            {billing.count === 1 ? "" : "s"}
                            {billing.overdue > 0 ? " · overdue" : ""}
                          </p>
                        </>
                      ) : lead.status === "active" ? (
                        <p className="text-[0.6rem] uppercase tracking-[0.16em] text-ink-400">
                          Not yet invoiced
                        </p>
                      ) : null}
                      <span className="mt-2 inline-flex items-center gap-1 text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-maroon-800 transition group-hover:gap-2">
                        {lead.status === "active" ? "Open & bill" : "Open"}
                        <IconArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </div>
                </Link>
              </Reveal>
            );
          })
        )}
      </div>
    </>
  );
}
