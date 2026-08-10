import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Invoices,
  Payments,
  ProjectLeads,
  Bookings,
  type Payment,
} from "@/lib/db/store";
import { Reveal } from "@/components/ui/Reveal";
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
  invoiceBalance,
  summarizeBilling,
  paymentsByInvoice,
  receiptNumbers,
  invoiceStatusMeta,
  installmentSequence,
} from "@/lib/finance";
import { cn } from "@/lib/utils";
import {
  IconChevronLeft,
  IconMail,
  IconBriefcase,
  IconLightning,
  IconClock,
  IconCheck,
  IconArrowRight,
} from "@/components/icons/Icon";

export const metadata: Metadata = { title: "Finance · Customer" };
export const dynamic = "force-dynamic";

/**
 * Everything about one customer's money, in one place.
 *
 * The engagement page answers "how is this project being billed"; this
 * answers "where does this person stand" — which is the question you
 * have when they call, and the one that used to require reading three
 * pages and adding up. A customer can have several engagements, and
 * money arrives against the person rather than against a project.
 *
 * Keyed by email because that's what actually identifies a payer
 * across leads, invoices and guest checkouts — not every payment has
 * an account behind it.
 */
export default async function FinanceCustomerPage({
  params,
}: {
  params: { email: string };
}) {
  const email = decodeURIComponent(params.email).trim().toLowerCase();
  if (!email.includes("@")) notFound();

  const [allInvoices, allPayments, leads, allBookings] = await Promise.all([
    Invoices.listAll(),
    Payments.listAll(),
    ProjectLeads.listForCustomer(email),
    Bookings.listAll(),
  ]);

  const invoices = allInvoices.filter(
    (i) => i.customer_email.toLowerCase() === email,
  );
  const payments = allPayments.filter(
    (p) => p.payer_email?.toLowerCase() === email,
  );

  // Nothing on record at all is a bad URL, not an empty customer.
  if (invoices.length === 0 && payments.length === 0 && leads.length === 0) {
    notFound();
  }

  const billing = summarizeBilling(invoices, allPayments);
  const grouped = paymentsByInvoice(allPayments);
  const ledger: Record<string, Payment[]> = {};
  for (const inv of invoices) ledger[inv.id] = grouped.get(inv.id) ?? [];

  // Receipt numbers come from the whole ledger, so the number here is
  // the one printed on the customer's copy.
  const receipts = receiptNumbers(allPayments);

  const name =
    invoices[0]?.customer_name ?? leads[0]?.customerName ?? email;
  const organization =
    invoices[0]?.organization ?? leads[0]?.organization ?? "";
  const firstName = name.split(" ")[0] ?? name;

  const sessions = allBookings.filter(
    (b) => b.email.toLowerCase() === email,
  ).length;

  return (
    <>
      <Reveal>
        <Link
          href="/finance/transactions"
          className="mb-6 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-ink-400 transition hover:text-maroon-800"
        >
          <IconChevronLeft className="h-3.5 w-3.5" />
          Back to ledger
        </Link>
      </Reveal>

      {/* Who they are */}
      <Reveal>
        <header className="rounded-3xl border border-cocoa-700/10 bg-bone-50 p-6 shadow-soft md:p-8">
          <p className="text-[0.6rem] font-semibold uppercase tracking-[0.22em] text-cocoa-600">
            Customer
          </p>
          <h1 className="mt-1 font-display text-display-sm text-ink-900">
            {name}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-ink-400">
            <a
              href={`mailto:${email}`}
              className="inline-flex items-center gap-1.5 text-maroon-800 hover:underline"
            >
              <IconMail className="h-3.5 w-3.5" />
              {email}
            </a>
            {organization ? <span>{organization}</span> : null}
            <span>
              {sessions} session{sessions === 1 ? "" : "s"} booked
            </span>
          </div>
        </header>
      </Reveal>

      {/* Where they stand */}
      <Reveal>
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <StatCard
            label="Billed to date"
            value={peso(billing.billed)}
            sub={`${billing.count} invoice${billing.count === 1 ? "" : "s"} issued`}
            Icon={IconLightning}
          />
          <StatCard
            label="Collected"
            value={peso(billing.collected)}
            sub={
              billing.billed > 0
                ? `${Math.round((billing.collected / billing.billed) * 100)}% of what was billed`
                : "Nothing billed yet"
            }
            tone="good"
            Icon={IconCheck}
          />
          <StatCard
            label="Outstanding"
            value={peso(billing.outstanding)}
            sub={
              billing.overdue > 0
                ? `${peso(billing.overdue)} past due`
                : billing.outstanding > 0
                  ? "Nothing overdue"
                  : "All settled"
            }
            tone={billing.overdue > 0 ? "warn" : undefined}
            Icon={IconClock}
          />
        </div>
      </Reveal>

      {/* Record money against them — the reason finance opens this page */}
      {invoices.length > 0 ? (
        <Reveal>
          <Panel className="mt-6" eyebrow="Money in" title="Record a payment">
            <p className="mb-4 text-xs text-ink-400">
              Cash handed over, or a transfer spotted on the statement.
              Posts to the ledger, issues a receipt, and comes off{" "}
              {firstName}&rsquo;s balance above.
            </p>
            <CashPaymentEncoder invoices={invoices} ledger={ledger} />
          </Panel>
        </Reveal>
      ) : null}

      {/* What they owe */}
      <Reveal>
        <Panel
          className="mt-6"
          eyebrow="Billing"
          title={`Invoices · ${invoices.length}`}
        >
          {invoices.length === 0 ? (
            <EmptyState
              text="nothing billed"
              sub="No invoices raised against this customer yet."
            />
          ) : (
            <ul className="space-y-3">
              {invoices.map((inv) => {
                const bal = invoiceBalance(inv, ledger[inv.id] ?? []);
                const meta = invoiceStatusMeta[inv.status]!;
                return (
                  <li
                    key={inv.id}
                    className="rounded-2xl border border-cocoa-700/10 bg-bone-50 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/finance/invoices/${inv.id}`}
                            className="font-mono text-xs font-semibold text-maroon-800 hover:underline"
                          >
                            {inv.number}
                          </Link>
                          <span
                            className={cn(
                              "rounded-full px-2.5 py-0.5 text-[0.55rem] font-bold uppercase tracking-[0.16em] ring-1",
                              meta.chip,
                            )}
                          >
                            {meta.label}
                          </span>
                        </div>
                        <Link
                          href={`/finance/project-leads/${inv.lead_id}`}
                          className="mt-1 block text-sm text-ink-900 hover:underline"
                        >
                          {inv.lead_title}
                        </Link>
                        <p className="text-xs text-ink-400">
                          Issued {formatDateShort(inv.issued_at)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-display text-lg tabular-nums text-ink-900">
                          {peso(bal.total)}
                        </p>
                        <p
                          className={cn(
                            "text-[0.65rem] tabular-nums",
                            bal.settled ? "text-maroon-800" : "text-cocoa-900",
                          )}
                        >
                          {bal.settled
                            ? "Settled in full"
                            : `${peso(bal.balance)} outstanding`}
                        </p>
                      </div>
                    </div>

                    {/* The plan, so "which instalment are we on" is
                        answerable without opening the invoice. */}
                    {bal.schedule.length > 1 ? (
                      <ul className="mt-3 space-y-1 border-t border-cocoa-700/8 pt-2">
                        {bal.schedule.map((t) => (
                          <li
                            key={t.id}
                            className="flex flex-wrap items-center justify-between gap-2 text-xs"
                          >
                            <span className="inline-flex items-center gap-2">
                              <span className="rounded-full bg-cocoa-700/10 px-2 py-0.5 text-[0.55rem] font-bold uppercase tracking-[0.1em] text-cocoa-700">
                                {installmentSequence(t)}
                              </span>
                              <span className="text-ink-900">{t.label}</span>
                              <span className="text-ink-400">
                                due {formatDateShort(t.due_at)}
                              </span>
                            </span>
                            <span
                              className={cn(
                                "tabular-nums",
                                t.settled
                                  ? "text-maroon-800"
                                  : t.overdue
                                    ? "font-medium text-cocoa-900"
                                    : "text-ink-400",
                              )}
                            >
                              {t.settled
                                ? `${peso(t.amount)} paid`
                                : `${peso(t.balance)} due`}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </Reveal>

      {/* What they've paid */}
      <Reveal>
        <Panel
          className="mt-6"
          eyebrow="Money received"
          title={`Payments · ${payments.length}`}
          href={`/finance/transactions?q=${encodeURIComponent(email)}`}
          hrefLabel="In ledger"
        >
          {payments.length === 0 ? (
            <EmptyState
              text="nothing received"
              sub="No payments on record from this email address."
            />
          ) : (
            <ul className="divide-y divide-cocoa-700/8">
              {payments.map((p) => (
                <li key={p.id}>
                  <Link
                    href={`/finance/transactions/${p.id}`}
                    className="group flex flex-wrap items-center gap-3 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink-900">
                        {p.description ?? "Payment"}
                      </p>
                      <p className="font-mono text-[0.68rem] text-ink-400">
                        {receipts.get(p.id)} · {p.reference} ·{" "}
                        {formatDateTime(p.created_at)}
                      </p>
                    </div>
                    <MethodChip method={p.method} />
                    <span className="font-display text-base tabular-nums text-ink-900">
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

      {/* Their engagements */}
      {leads.length > 0 ? (
        <Reveal>
          <Panel
            className="mt-6"
            eyebrow="Engagements"
            title={`Project leads · ${leads.length}`}
          >
            <ul className="divide-y divide-cocoa-700/8">
              {leads.map((l) => (
                <li key={l.id}>
                  <Link
                    href={`/finance/project-leads/${l.id}`}
                    className="group flex flex-wrap items-center gap-3 py-3"
                  >
                    <IconBriefcase className="h-4 w-4 shrink-0 text-cocoa-600" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink-900">
                        {l.title}
                      </p>
                      <p className="text-xs text-ink-400">
                        {l.status} · started {formatDateShort(l.startedAt)} ·{" "}
                        {l.docs.length} document{l.docs.length === 1 ? "" : "s"}
                      </p>
                    </div>
                    <IconArrowRight className="h-3.5 w-3.5 text-ink-400 transition group-hover:translate-x-0.5 group-hover:text-maroon-800" />
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        </Reveal>
      ) : null}
    </>
  );
}
