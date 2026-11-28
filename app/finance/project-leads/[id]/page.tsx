import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProjectLeads, Payments, Invoices, docLabel } from "@/lib/db/store";
import { Reveal } from "@/components/ui/Reveal";
import { InvoiceEncoder } from "@/components/finance/InvoiceEncoder";
import { InvoiceList } from "@/components/finance/InvoiceList";
import { CashPaymentEncoder } from "@/components/finance/CashPaymentEncoder";
import {
  Panel,
  StatCard,
  StatusChip,
  MethodChip,
  EmptyState,
} from "@/components/finance/FinanceUI";
import {
  peso,
  formatDateShort,
  formatDateTime,
  summarize,
  summarizeBilling,
  paymentsByInvoice,
  docLabelMeta,
} from "@/lib/finance";
import { cn } from "@/lib/utils";
import {
  IconChevronLeft,
  IconMail,
  IconBriefcase,
  IconCheck,
  IconClose,
  IconArrowRight,
  IconArrowUpRight,
  IconLightning,
  IconPlus,
} from "@/components/icons/Icon";

export const metadata: Metadata = { title: "Finance · Project Lead" };
export const dynamic = "force-dynamic";

const statusStyles: Record<string, string> = {
  active: "bg-maroon-50 text-maroon-800",
  draft: "bg-gold-500/15 text-cocoa-900",
  archived: "bg-bone-100 text-ink-400",
};

export default async function FinanceLeadDetail({
  params,
}: {
  params: { id: string };
}) {
  const lead = await ProjectLeads.byId(params.id);
  if (!lead) notFound();

  const [allPayments, invoices] = await Promise.all([
    Payments.listAll(),
    Invoices.listForLead(params.id),
  ]);

  // Payments applied to this engagement's invoices, keyed by invoice —
  // the input to every balance shown on this page.
  const grouped = paymentsByInvoice(allPayments);
  const ledger: Record<string, typeof allPayments> = {};
  for (const inv of invoices) ledger[inv.id] = grouped.get(inv.id) ?? [];

  const billing = summarizeBilling(invoices, allPayments);
  // Only a live engagement can be billed — a draft isn't scoped yet and
  // an archived one is closed. The API enforces this too.
  const canInvoice = lead.status === "active";
  // Money from this customer — the lead's commercial side, which is the
  // reason finance opens a lead at all.
  const billed = allPayments.filter(
    (p) => p.payer_email?.toLowerCase() === lead.customerEmail.toLowerCase(),
  );
  const money = summarize(billed);

  const firstName = lead.customerName.split(" ")[0] ?? lead.customerName;
  const contract = lead.docs.find((d) => docLabel(d) === "contract");

  return (
    <>
      <Reveal>
        <Link
          href="/finance/project-leads"
          className="mb-6 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-ink-400 transition hover:text-maroon-800"
        >
          <IconChevronLeft className="h-3.5 w-3.5" />
          Back to project leads
        </Link>
      </Reveal>

      <Reveal>
        <header className="rounded-3xl border border-cocoa-700/10 bg-bone-50 p-6 shadow-soft md:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "rounded-full px-2.5 py-0.5 text-[0.7rem] font-bold uppercase tracking-[0.1em]",
                statusStyles[lead.status],
              )}
            >
              {lead.status}
            </span>
            <span className="text-[0.7rem] uppercase tracking-[0.1em] text-ink-400">
              Owner · {lead.owner}
            </span>
            <span className="text-[0.7rem] uppercase tracking-[0.1em] text-ink-400">
              Started {formatDateShort(lead.startedAt)}
            </span>
          </div>

          <h1 className="mt-3 font-display text-display-sm text-ink-900">
            {lead.title}
          </h1>
          <p className="mt-2 max-w-3xl text-sm text-ink-400">{lead.summary}</p>

          <div className="mt-5 grid gap-4 border-t border-cocoa-700/10 pt-5 sm:grid-cols-3">
            {/* Opens everything this person owes and has paid across
                every engagement — the money follows the customer, not
                the project. */}
            <Info
              label="Customer"
              value={
                <Link
                  href={`/finance/customers/${encodeURIComponent(lead.customerEmail)}`}
                  className="inline-flex items-center gap-1.5 font-medium text-maroon-800 hover:underline"
                >
                  {lead.customerName}
                  <IconArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              }
            />
            <Info
              label="Email"
              value={
                <a
                  href={`mailto:${lead.customerEmail}`}
                  className="inline-flex items-center gap-1.5 text-maroon-800 hover:underline"
                >
                  <IconMail className="h-3.5 w-3.5" />
                  {lead.customerEmail}
                </a>
              }
            />
            <Info label="Organisation" value={lead.organization} />
          </div>

          <Link
            href={`/finance/customers/${encodeURIComponent(lead.customerEmail)}`}
            className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-cocoa-700/20 px-4 py-2 text-xs font-medium text-cocoa-700 transition hover:border-maroon-700 hover:text-maroon-800"
          >
            Open customer details
            <IconArrowRight className="h-3.5 w-3.5" />
          </Link>
        </header>
      </Reveal>

      {/* Contract status — the reason finance is here. */}
      <Reveal>
        <div
          className={cn(
            "mt-4 flex flex-wrap items-center gap-3 rounded-3xl border p-5",
            contract
              ? "border-maroon-700/20 bg-maroon-50/50"
              : "border-gold-500/40 bg-gold-500/10",
          )}
        >
          {contract ? (
            <IconCheck className="h-5 w-5 shrink-0 text-maroon-800" />
          ) : (
            <IconClose className="h-5 w-5 shrink-0 text-cocoa-700" />
          )}
          <div className="min-w-0 flex-1">
            <p className="font-display text-base text-ink-900">
              {contract
                ? `Contract on file — ${contract.name}`
                : "No contract attached to this engagement yet."}
            </p>
            <p className="text-xs text-cocoa-700">
              {contract
                ? `${contract.size} · uploaded by ${contract.uploadedBy} on ${formatDateTime(contract.uploadedAt)}`
                : "Attach the signed contract below so invoices raised against this lead have a paper trail."}
            </p>
          </div>
          {contract?.has_bytes ? (
            <a
              href={`/api/admin/project-leads/${lead.id}/docs/${contract.id}`}
              download={contract.name}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-maroon-800 px-4 py-2 text-xs font-medium text-cream-50 transition hover:bg-maroon-700"
            >
              Download contract
              <IconArrowRight className="h-3.5 w-3.5" />
            </a>
          ) : (
            <a
              href="#documents"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-maroon-800 px-4 py-2 text-xs font-medium text-cream-50 shadow-soft transition hover:-translate-y-0.5 hover:bg-maroon-700"
            >
              <IconPlus className="h-3.5 w-3.5" />
              Attach contract
            </a>
          )}
        </div>
      </Reveal>

      {/* No Session Tracker here (client, 28 November 2026): sessions are
          the Consultant's. The accountant's page is the money: contract,
          invoices, and cash or bank payments. */}

      {/* Commercials */}
      <Reveal>
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <StatCard
            label="Collected from this customer"
            value={peso(money.netRevenue)}
            sub={`${money.counts.verified} payment${money.counts.verified === 1 ? "" : "s"} on record`}
            tone="good"
            Icon={IconLightning}
          />
          <StatCard
            label="Average payment"
            value={peso(money.averageTicket)}
            sub={
              billed.length > 0
                ? `Latest ${formatDateShort(billed[0]!.created_at)}`
                : "Nothing billed yet"
            }
            Icon={IconArrowRight}
          />
          <StatCard
            label="Documents"
            value={String(lead.docs.length)}
            sub={
              [...new Set(lead.docs.map((d) => docLabel(d)))]
                .map((l) => docLabelMeta[l]?.label ?? l)
                .join(", ") || "Nothing attached yet"
            }
            tone="dark"
            Icon={IconBriefcase}
          />
        </div>
      </Reveal>

      {/* ─── Invoicing ───────────────────────────────────────────────── */}
      <Reveal>
        <Panel
          className="mt-6"
          eyebrow="Billing"
          title={`Invoices · ${invoices.length}`}
        >
          {/* Billing position, ahead of the list. Computed from money
              actually received, so a part-paid invoice lands on both
              sides of the ledger rather than being rounded to one. */}
          <div className="mb-5 grid gap-3 sm:grid-cols-4">
            <Figure label="Billed" value={peso(billing.billed)} />
            <Figure label="Collected" value={peso(billing.collected)} strong />
            <Figure
              label="Outstanding"
              value={peso(billing.outstanding)}
              sub={
                billing.overdue > 0
                  ? `${peso(billing.overdue)} overdue`
                  : "None overdue"
              }
              warn={billing.overdue > 0}
            />
            <Figure
              label="Contract"
              value={contract ? "On file" : "Missing"}
              sub={contract ? contract.name : "Attach it in Documents below"}
              warn={!contract}
            />
          </div>

          {/* How far through collecting this engagement is, in one
              line. The figures above answer "how much"; this answers
              "are we nearly done", which is the question someone
              actually opens the page with. */}
          {billing.billed > 0 ? (
            <div className="mb-5 rounded-2xl border border-cocoa-700/10 bg-bone-50 p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-ink-400">
                  Collected to date
                </p>
                <p className="text-xs tabular-nums text-ink-400">
                  {Math.round((billing.collected / billing.billed) * 100)}% of{" "}
                  {peso(billing.billed)}
                </p>
              </div>
              <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-bone-200">
                <div
                  style={{
                    width: `${Math.min(100, Math.round((billing.collected / billing.billed) * 100))}%`,
                  }}
                  className={cn(
                    "h-full rounded-full transition-all",
                    billing.outstanding === 0
                      ? "bg-maroon-700"
                      : "bg-gradient-to-r from-maroon-800 to-gold-500",
                  )}
                />
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-maroon-800">
                  {peso(billing.collected)} collected
                </span>
                <span
                  className={cn(
                    billing.overdue > 0 ? "font-medium text-cocoa-900" : "text-ink-400",
                  )}
                >
                  {billing.outstanding === 0
                    ? "Nothing outstanding"
                    : `${peso(billing.outstanding)} still to collect`}
                </span>
              </div>
            </div>
          ) : null}

          {/* The two things finance does here, side by side and visible
              without opening anything: raise a claim, and record money
              that arrived outside the gateway. */}
          <div className="mb-5 space-y-4">
            {canInvoice ? (
              <InvoiceEncoder
                leadId={lead.id}
                leadTitle={lead.title}
                customerName={lead.customerName}
              />
            ) : null}

            {/* Cash or bank, on every project (client, 28 November 2026):
                money paid by hand is recorded here, the online payment
                comes in through Xendit by itself. */}
            <div className="rounded-2xl border border-gold-500/40 bg-gold-500/[0.06] p-4">
              <p className="text-[0.72rem] font-semibold uppercase tracking-[0.1em] text-cocoa-600">
                Cash or bank payment
              </p>
              <p className="mb-3 mt-0.5 text-xs text-ink-400">
                Customer paid by hand? Record it here. The OR number is made by
                the system and printed on the receipt.
              </p>
              {invoices.length > 0 ? (
                <CashPaymentEncoder invoices={invoices} ledger={ledger} />
              ) : (
                <p className="text-xs text-ink-700">
                  Raise an invoice first; the payment is recorded against it.
                </p>
              )}
            </div>
          </div>

          {!canInvoice ? (
            <p className="mb-5 rounded-2xl border border-cocoa-700/10 bg-bone-100/60 p-4 text-xs text-ink-400">
              This engagement is <strong className="text-ink-900">{lead.status}</strong>,
              so new invoices can&rsquo;t be raised against it. Existing
              invoices stay readable, and payments against them can still
              be recorded.
            </p>
          ) : null}

          <InvoiceList invoices={invoices} ledger={ledger} />
        </Panel>
      </Reveal>

      {/* The document library is gone from here. Everything shared with a
          client now belongs to the session it was shared at, and the one
          file Finance needs — the contract an invoice is raised against —
          is on the strip near the top with its download. */}

      {/* Payments from this customer */}
      <Reveal>
        <Panel
          className="mt-6"
          eyebrow="Billing history"
          title={`Payments from ${firstName}`}
          href={`/finance/transactions?q=${encodeURIComponent(lead.customerEmail)}`}
          hrefLabel="In ledger"
        >
          {billed.length === 0 ? (
            <EmptyState
              text="nothing billed yet"
              sub="No payments on record for this customer's email address."
            />
          ) : (
            <ul className="divide-y divide-cocoa-700/8">
              {billed.slice(0, 10).map((p) => (
                <li key={p.id}>
                  <Link
                    href={`/finance/transactions/${p.id}`}
                    className="group flex flex-wrap items-center gap-3 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink-900">
                        {p.description ?? "Payment"}
                      </p>
                      <p className="font-mono text-[0.72rem] text-ink-400">
                        {p.reference} · {formatDateTime(p.created_at)}
                      </p>
                    </div>
                    <MethodChip method={p.method} />
                    <span className="font-display text-base text-ink-900 tabular-nums">
                      {peso(p.amount)}
                    </span>
                    <StatusChip status={p.status} />
                    <IconArrowRight className="h-3.5 w-3.5 text-ink-400 transition group-hover:translate-x-0.5 group-hover:text-maroon-800" />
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

function Figure({
  label,
  value,
  sub,
  strong,
  warn,
}: {
  label: string;
  value: string;
  sub?: string;
  strong?: boolean;
  warn?: boolean;
}) {
  return (
    <div
      className={cn(
        "stat-tile rounded-2xl border p-4",
        warn
          ? "border-gold-500/40 bg-gold-500/10"
          : strong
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
      {sub ? (
        <p className="truncate text-[0.7rem] text-ink-400" title={sub}>
          {sub}
        </p>
      ) : null}
    </div>
  );
}

function Info({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <p className="text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-ink-400">
        {label}
      </p>
      <p className="mt-0.5 text-sm text-ink-900">{value}</p>
    </div>
  );
}
