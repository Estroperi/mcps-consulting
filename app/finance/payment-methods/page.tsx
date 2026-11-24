import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser, canAccessFinance } from "@/lib/auth";
import { PaymentChannels, paymentChannelView } from "@/lib/db/store";
import { PaymentChannelsEditor } from "@/components/finance/PaymentChannelsEditor";

export const metadata: Metadata = { title: "Payment methods" };
export const dynamic = "force-dynamic";

/**
 * The accounts customers pay invoices into, each with its QR code
 * (client, 24 November 2026: "multiple QR payments").
 */
export default async function PaymentMethodsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/finance/payment-methods");
  if (!canAccessFinance(user)) redirect("/");

  const channels = (await PaymentChannels.all()).map(paymentChannelView);

  return (
    <div className="max-w-4xl space-y-6">
      <header className="mb-2">
        <p className="font-script text-3xl text-maroon-700/80 -rotate-2">where clients pay,</p>
        <h1 className="mt-1 font-display text-display-md text-ink-900">Payment methods.</h1>
        <p className="mt-2 max-w-2xl text-sm text-ink-400">
          Add every GCash, Maya or bank account clients may pay an invoice into, and upload its QR
          code. Clients choose one on the pay screen (My Profile, Project and Billing), send the
          exact amount, then enter the reference number from their receipt.
        </p>
      </header>
      <PaymentChannelsEditor initial={channels} />
    </div>
  );
}
