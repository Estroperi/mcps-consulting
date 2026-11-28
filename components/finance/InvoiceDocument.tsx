import type { Invoice, Payment } from "@/lib/db/store";
import {
  peso,
  formatDateShort,
  vatBreakdown,
  lineUnitLabels,
  invoiceBalance,
  installmentSequence,
} from "@/lib/finance";
import { site, billing, billingIncomplete } from "@/lib/site";
import { cn } from "@/lib/utils";
import { IconLogomark, IconCheck } from "@/components/icons/Icon";

/**
 * The invoice as a document — what gets printed, saved to PDF, and sent
 * to a client, as opposed to the console panel finance works in.
 *
 * Mirrors what a Philippine consulting invoice actually has to carry:
 * registered name and address, TIN, the billing period or milestone,
 * line items, VAT shown separately, terms, and where to send the money.
 *
 * Anything the business hasn't configured yet renders as a visible
 * placeholder rather than a plausible-looking value — see lib/site.ts.
 * A document that looks finished and isn't is the failure mode worth
 * designing against here.
 */
export function InvoiceDocument({
  invoice,
  payments = [],
}: {
  invoice: Invoice;
  /** Anything already received, so the document can show a running balance. */
  payments?: Payment[];
}) {
  const tax = vatBreakdown(invoice);
  const balance = invoiceBalance(invoice, payments);
  const missing = billingIncomplete();
  const staggered = invoice.installments.length > 1;

  return (
    <article className="relative overflow-hidden rounded-3xl border border-cocoa-700/15 bg-bone-50 p-6 shadow-soft md:p-10 print:rounded-none print:border-0 print:shadow-none">
      {balance.settled ? (
        <span className="pointer-events-none absolute right-6 top-16 -rotate-12 rounded-2xl border-4 border-maroon-800 px-6 py-2 font-display text-3xl uppercase tracking-[0.1em] text-maroon-800 opacity-15 md:text-4xl">
          Paid
        </span>
      ) : null}

      {/* Letterhead */}
      <header className="flex flex-wrap items-start justify-between gap-6 border-b border-cocoa-700/15 pb-8">
        <div className="flex items-center gap-3">
          <IconLogomark className="h-12 w-12" />
          <div>
            <p className="font-display text-xl font-semibold text-ink-900">
              {site.legalName}
            </p>
            <p className="text-xs text-ink-400">
              HR &amp; Organisational Development
            </p>
            <p className="mt-1 text-xs text-ink-400">
              <Fact value={billing.address} placeholder="Registered address not set" />
            </p>
            <p className="text-xs text-ink-400">
              TIN: <Fact value={billing.tin} placeholder="TIN not set" /> · Tel:{" "}
              {billing.phone}
            </p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-cocoa-600">
            {tax.taxed ? "VAT Invoice" : "Invoice"}
          </p>
          <p className="mt-1 font-mono text-xl font-semibold text-maroon-800">
            {invoice.number}
          </p>
          <p className="mt-1 text-xs text-ink-400">
            Issued {formatDateShort(invoice.issued_at)}
          </p>
          <p className="text-xs text-ink-400">
            Due {formatDateShort(invoice.due_at)}
          </p>
        </div>
      </header>

      {/* Parties */}
      <div className="grid gap-8 border-b border-cocoa-700/10 py-8 sm:grid-cols-2">
        <Block label="Invoice to">
          <p className="font-display text-lg text-ink-900">
            {invoice.organization || invoice.customer_name}
          </p>
          {invoice.organization ? (
            <p className="text-sm text-ink-400">Attn: {invoice.customer_name}</p>
          ) : null}
          <p className="text-sm text-ink-400">{invoice.customer_email}</p>
        </Block>

        <Block label="Engagement">
          <Line k="Project" v={invoice.lead_title} />
          <Line k="Currency" v={invoice.currency} />
          <Line
            k="Terms"
            v={`Net ${billing.paymentTermsDays} days`}
          />
          {staggered ? (
            <Line
              k="Schedule"
              v={`${invoice.installments.length} instalments`}
            />
          ) : null}
        </Block>
      </div>

      {/* Line items */}
      <div className="py-8">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-cocoa-700/15 text-left">
              <th className="pb-2 text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-ink-400">
                Description
              </th>
              <th className="pb-2 text-right text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-ink-400">
                Rate
              </th>
              <th className="pb-2 text-right text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-ink-400">
                Qty / Hrs
              </th>
              <th className="pb-2 text-right text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-ink-400">
                Amount
              </th>
            </tr>
          </thead>
          <tbody>
            {invoice.items.map((it, i) => {
              const labels = lineUnitLabels(it.unit);
              return (
                <tr key={i} className="border-b border-cocoa-700/8">
                  <td className="py-3.5">
                    <p className="font-medium text-ink-900">{it.description}</p>
                    <p className="text-xs text-ink-400">
                      {it.unit === "hour" ? "Time & materials" : "Fixed fee"}
                    </p>
                  </td>
                  <td className="py-3.5 text-right tabular-nums text-ink-400">
                    {peso(it.unit_amount)}
                    <span className="block text-[0.7rem] uppercase tracking-[0.08em]">
                      {labels.rate}
                    </span>
                  </td>
                  <td className="py-3.5 text-right tabular-nums text-ink-400">
                    {it.quantity}
                    <span className="block text-[0.7rem] uppercase tracking-[0.08em]">
                      {labels.qty}
                    </span>
                  </td>
                  <td className="py-3.5 text-right tabular-nums text-ink-900">
                    {peso(it.quantity * it.unit_amount)}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={3} className="pt-4 text-right text-sm text-ink-400">
                Subtotal
              </td>
              <td className="pt-4 text-right tabular-nums text-ink-900">
                {peso(tax.subtotal)}
              </td>
            </tr>
            {tax.taxed ? (
              <tr>
                <td colSpan={3} className="pt-1.5 text-right text-sm text-ink-400">
                  {Math.round(tax.rate * 100)}% VAT
                </td>
                <td className="pt-1.5 text-right tabular-nums text-ink-900">
                  {peso(tax.vat)}
                </td>
              </tr>
            ) : null}
            <tr>
              <td
                colSpan={3}
                className="pt-3 text-right text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-ink-400"
              >
                Total amount due
              </td>
              <td className="pt-3 text-right">
                <span className="font-display text-2xl tabular-nums text-ink-900">
                  {peso(tax.total)}
                </span>
              </td>
            </tr>
            {balance.paid > 0 ? (
              <>
                <tr>
                  <td colSpan={3} className="pt-1.5 text-right text-sm text-ink-400">
                    Less payments received
                  </td>
                  <td className="pt-1.5 text-right tabular-nums text-maroon-800">
                    −{peso(balance.paid)}
                  </td>
                </tr>
                <tr>
                  <td
                    colSpan={3}
                    className="pt-2 text-right text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-ink-400"
                  >
                    Balance
                  </td>
                  <td className="pt-2 text-right">
                    <span
                      className={cn(
                        "font-display text-xl tabular-nums",
                        balance.settled ? "text-maroon-800" : "text-ink-900",
                      )}
                    >
                      {balance.settled ? "Settled in full" : peso(balance.balance)}
                    </span>
                  </td>
                </tr>
              </>
            ) : null}
          </tfoot>
        </table>
      </div>

      {/* Payment schedule */}
      {staggered ? (
        <div className="border-t border-cocoa-700/10 py-6">
          <p className="mb-3 text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-cocoa-600">
            Payment schedule
          </p>
          <table className="w-full text-sm">
            <tbody>
              {balance.schedule.map((t) => (
                <tr key={t.id} className="border-b border-cocoa-700/8 last:border-0">
                  <td className="py-2.5">
                    <span className="inline-flex items-center gap-2 text-ink-900">
                      {t.settled ? (
                        <IconCheck className="h-3.5 w-3.5 text-maroon-800" />
                      ) : null}
                      <span className="text-ink-400">
                        {installmentSequence(t)}
                      </span>
                      {t.label}
                    </span>
                  </td>
                  <td className="py-2.5 text-right text-xs text-ink-400">
                    due {formatDateShort(t.due_at)}
                  </td>
                  <td className="py-2.5 text-right tabular-nums text-ink-900">
                    {peso(t.amount)}
                  </td>
                  <td className="py-2.5 text-right text-xs">
                    {t.settled ? (
                      <span className="text-maroon-800">Paid</span>
                    ) : (
                      <span className="text-cocoa-700">
                        {peso(t.balance)} due
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {invoice.notes ? (
        <p className="border-t border-cocoa-700/10 pt-5 text-xs leading-relaxed text-ink-400">
          {invoice.notes}
        </p>
      ) : null}

      {/* Terms and remittance */}
      <footer className="mt-6 border-t border-cocoa-700/15 pt-6">
        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <p className="text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-cocoa-600">
              Payment terms
            </p>
            <p className="mt-2 text-xs leading-relaxed text-ink-400">
              Payable within {billing.paymentTermsDays} days of the date above,
              in any of these ways:
            </p>
            <ul className="mt-2 space-y-1 text-xs leading-relaxed text-ink-400">
              <li>
                <span className="font-semibold text-ink-900">Online:</span> My
                profile &rsaquo; Project and Billing &rsaquo; Pay online (Xendit).
              </li>
              <li>
                <span className="font-semibold text-ink-900">Bank deposit:</span>{" "}
                to the account opposite; send us the deposit slip.
              </li>
              <li>
                <span className="font-semibold text-ink-900">Cash:</span> to our
                accountant, who issues an official receipt with its OR number.
              </li>
            </ul>
          </div>
          <div>
            <p className="text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-cocoa-600">
              Bank details
            </p>
            <div className="mt-2 space-y-1 text-xs">
              <Line
                k="Bank"
                v={<Fact value={billing.bank.name} placeholder="Bank not set" />}
              />
              <Line
                k="Account name"
                v={
                  <Fact
                    value={billing.bank.accountName}
                    placeholder="Account name not set"
                  />
                }
              />
              <Line
                k="Account no."
                v={
                  <Fact
                    value={billing.bank.accountNumber}
                    placeholder="Account number not set"
                  />
                }
              />
            </div>
          </div>
        </div>

        <p className="mt-6 text-[0.72rem] text-ink-400">
          This invoice is computer-generated and valid without a signature.
          Please quote {invoice.number} on your remittance.
        </p>

        {/* Loud, and print:hidden — a warning is for whoever is about to
            send this, not for the client who receives it. */}
        {missing.length > 0 ? (
          <p className="mt-4 rounded-2xl border border-gold-500/50 bg-gold-500/10 px-4 py-3 text-xs text-cocoa-900 print:hidden">
            <strong className="font-semibold">Not ready to send.</strong> Set the{" "}
            {missing.join(", ")} in{" "}
            <code className="font-mono text-[0.7rem]">lib/site.ts</code> — the
            document is printing placeholders where those should be.
          </p>
        ) : null}
      </footer>
    </article>
  );
}

/** Renders a configured value, or a visible marker that it isn't set. */
function Fact({ value, placeholder }: { value: string; placeholder: string }) {
  if (value) return <>{value}</>;
  return (
    <span className="rounded bg-gold-500/20 px-1.5 py-0.5 font-medium text-cocoa-900">
      [{placeholder}]
    </span>
  );
}

function Block({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="mb-2 text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-cocoa-600">
        {label}
      </p>
      {children}
    </div>
  );
}

function Line({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-cocoa-700/6 py-1.5 last:border-0">
      <span className="text-xs text-ink-400">{k}</span>
      <span className="text-right text-sm text-ink-900">{v}</span>
    </div>
  );
}
