import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Payments } from "@/lib/db/store";
import { getCurrentUser } from "@/lib/auth";
import { receiptNumbers, isReceiptable } from "@/lib/finance";
import { ReceiptDocument } from "@/components/finance/ReceiptDocument";
import { PrintButton } from "@/components/finance/PrintButton";
import { Reveal } from "@/components/ui/Reveal";
import { IconChevronLeft } from "@/components/icons/Icon";

export const metadata: Metadata = { title: "Receipt" };
export const dynamic = "force-dynamic";

/**
 * The customer's own copy of a receipt.
 *
 * Same document finance prints, same receipt number — issued from the
 * full ledger so the two copies can never disagree. Guarded to the payer:
 * a receipt id in the URL isn't an authorisation to read it.
 */
export default async function CustomerReceiptPage({
  params,
}: {
  params: { id: string };
}) {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=/dashboard/receipts/${params.id}`);

  const payment = await Payments.byId(params.id);
  if (!payment || !isReceiptable(payment)) notFound();

  const owned =
    payment.user_id === user.id ||
    payment.payer_email?.toLowerCase() === user.email.toLowerCase();
  if (!owned) notFound();

  const all = await Payments.listAll();
  const receiptNo = receiptNumbers(all).get(payment.id) ?? "—";

  return (
    <section className="container-x py-14">
      <Reveal>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link
            href="/dashboard/project"
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-ink-400 transition hover:text-maroon-800"
          >
            <IconChevronLeft className="h-3.5 w-3.5" />
            Back to project and billing
          </Link>
          <PrintButton />
        </div>
      </Reveal>

      <Reveal>
        <ReceiptDocument payment={payment} receiptNo={receiptNo} />
      </Reveal>

      <p className="mt-6 text-center text-xs text-ink-400 print:hidden">
        Keep this for your records. Questions about a charge?{" "}
        <Link href="/contact" className="text-maroon-800 underline-grow">
          Get in touch
        </Link>
        .
      </p>
    </section>
  );
}
