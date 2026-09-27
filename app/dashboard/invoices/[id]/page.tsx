import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Invoices, Payments } from "@/lib/db/store";
import { getCurrentUser } from "@/lib/auth";
import { InvoiceDocument } from "@/components/finance/InvoiceDocument";
import { PrintButton } from "@/components/finance/PrintButton";
import { Reveal } from "@/components/ui/Reveal";
import { IconChevronLeft } from "@/components/icons/Icon";

export const metadata: Metadata = { title: "Invoice" };
export const dynamic = "force-dynamic";

/**
 * The customer's copy of an invoice.
 *
 * Same document finance prints — one source, so the two copies can't
 * disagree about what was billed. Guarded to the customer it was
 * addressed to, and drafts are invisible: an invoice that hasn't been
 * sent isn't yet a claim on anyone's money.
 */
export default async function CustomerInvoicePage({
  params,
}: {
  params: { id: string };
}) {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=/dashboard/invoices/${params.id}`);

  const invoice = await Invoices.byId(params.id);
  // Same 404 for "doesn't exist", "isn't yours" and "isn't sent yet" —
  // an invoice number shouldn't be probeable from a signed-in account.
  if (
    !invoice ||
    invoice.customer_email.toLowerCase() !== user.email.toLowerCase() ||
    invoice.status === "draft"
  ) {
    notFound();
  }

  const payments = await Payments.listForInvoice(invoice.id);

  return (
    <section className="container-x py-14">
      <Reveal>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link
            href="/dashboard/project"
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-ink-400 transition hover:text-maroon-800"
          >
            <IconChevronLeft className="h-3.5 w-3.5" />
            Back to project and billing
          </Link>
          <PrintButton />
        </div>
      </Reveal>

      <Reveal>
        <InvoiceDocument invoice={invoice} payments={payments} />
      </Reveal>

      <p className="mt-6 text-center text-xs text-ink-400 print:hidden">
        Pay a tranche online from{" "}
        <Link href="/dashboard/project" className="text-maroon-800 underline-grow">
          the Project and Billing tab
        </Link>
        , or settle by bank transfer or cash using the details above.
      </p>
    </section>
  );
}
