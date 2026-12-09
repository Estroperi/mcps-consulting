import "server-only";
import { Invoices } from "@/lib/db/store";
import { recordInvoicePayment } from "@/lib/payments/record";
import {
  decodeRef,
  getCheckout,
  isPaid,
  methodFor,
  paymentIdFor,
  xenditTestMode,
  type CheckoutRef,
} from "@/lib/payments/xendit";

export type CheckoutState =
  | { state: "paid"; payment_id: string; receipt_href: string; amount: number }
  | { state: "pending" }
  | { state: "expired" }
  | { state: "error"; error: string };

/**
 * Asks Xendit itself whether a checkout was paid and, if so, records it
 * (once) against the invoice. Called by the customer's status check and
 * by Xendit's webhook — neither one's word is taken for the payment.
 */
export async function confirmCheckout(
  xenditId: string,
  opts: { onlyFor?: string } = {},
): Promise<CheckoutState & { ref?: CheckoutRef }> {
  const x = await getCheckout(xenditId);
  const ref = decodeRef(x.external_id);
  if (!ref) return { state: "error", error: "Not one of our checkouts." };
  if (opts.onlyFor && ref.user !== opts.onlyFor) return { state: "error", error: "Not found." };

  if (x.status === "EXPIRED") return { state: "expired", ref };
  if (!isPaid(x)) return { state: "pending", ref };

  const invoice = await Invoices.byId(ref.invoice);
  if (!invoice) return { state: "error", error: "Invoice not found.", ref };

  const { method, label } = methodFor(x);
  const result = await recordInvoicePayment({
    payer: { id: ref.user, email: invoice.customer_email, name: invoice.customer_name, role: "client" },
    invoice,
    installment_id: ref.tranche,
    amount: x.paid_amount ?? x.amount,
    method,
    reference: x.id,
    via: `${label} via Xendit`,
    notes: `Paid online with ${label} through Xendit${xenditTestMode() ? " (test mode, no real money)" : ""}`,
    payment_id: paymentIdFor(x.id),
    recorded_by: "Xendit",
  });
  if (!result.ok) return { state: "error", error: result.error, ref };
  return {
    state: "paid",
    payment_id: result.payment.id,
    receipt_href: `/dashboard/receipts/${result.payment.id}`,
    amount: result.payment.amount,
    ref,
  };
}
