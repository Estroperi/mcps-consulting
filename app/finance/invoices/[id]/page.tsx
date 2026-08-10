import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Invoices, Payments } from "@/lib/db/store";
import { InvoiceDocument } from "@/components/finance/InvoiceDocument";
import { CashPaymentEncoder } from "@/components/finance/CashPaymentEncoder";
import { PaymentPlanEditor } from "@/components/finance/PaymentPlanEditor";
import { PrintButton } from "@/components/finance/PrintButton";
import { Reveal } from "@/components/ui/Reveal";
import { IconChevronLeft } from "@/components/icons/Icon";

export const metadata: Metadata = { title: "Finance · Invoice" };
export const dynamic = "force-dynamic";

/**
 * The invoice as the client will see it, from the finance side.
 *
 * Everything except the document is `print:hidden`, so hitting Print
 * here produces the invoice alone — that's the send path until email
 * delivery is wired up.
 */
export default async function FinanceInvoicePage({
  params,
}: {
  params: { id: string };
}) {
  const invoice = await Invoices.byId(params.id);
  if (!invoice) notFound();

  const payments = await Payments.listForInvoice(invoice.id);

  return (
    <>
      <div className="print:hidden">
        <Reveal>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <Link
              href={`/finance/project-leads/${invoice.lead_id}`}
              className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-ink-400 transition hover:text-maroon-800"
            >
              <IconChevronLeft className="h-3.5 w-3.5" />
              Back to engagement
            </Link>
            <PrintButton />
          </div>
        </Reveal>

        {invoice.status === "draft" ? (
          <Reveal>
            <p className="mb-4 rounded-2xl border border-cocoa-700/15 bg-bone-100/60 px-4 py-3 text-xs text-ink-400">
              This invoice is still a <strong className="text-ink-900">draft</strong>.
              Mark it sent on the engagement page once it goes out — the client
              can&rsquo;t see or pay a draft.
            </p>
          </Reveal>
        ) : (
          /* Record against this invoice without going back to the
             engagement. Looking at an invoice and being told money
             arrived against it is the same moment. */
          <Reveal>
            <div className="mb-6 space-y-4 rounded-3xl border border-cocoa-700/10 bg-bone-50 p-5 shadow-soft">
              <div>
                <p className="mb-3 text-[0.58rem] font-semibold uppercase tracking-[0.2em] text-ink-400">
                  Payment received on this invoice?
                </p>
                <CashPaymentEncoder
                  invoices={[invoice]}
                  ledger={{ [invoice.id]: payments }}
                />
              </div>
              <div className="border-t border-cocoa-700/10 pt-4">
                <p className="mb-3 text-[0.58rem] font-semibold uppercase tracking-[0.2em] text-ink-400">
                  Payment plan ·{" "}
                  {invoice.installments.length === 1
                    ? "due in full"
                    : `${invoice.installments.length} instalments`}
                </p>
                <PaymentPlanEditor invoice={invoice} payments={payments} />
              </div>
            </div>
          </Reveal>
        )}
      </div>

      <Reveal>
        <InvoiceDocument invoice={invoice} payments={payments} />
      </Reveal>
    </>
  );
}
