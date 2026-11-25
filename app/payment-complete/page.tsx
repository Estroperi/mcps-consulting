import type { Metadata } from "next";
import Link from "next/link";
import { IconCheck, IconClose } from "@/components/icons/Icon";

export const metadata: Metadata = {
  title: "Payment",
  robots: { index: false, follow: false },
};

/**
 * Where Xendit sends the payer after checkout. Public, because the payer
 * may have paid on a phone that isn't logged in; the invoice itself
 * updates on its own once Xendit confirms the payment.
 */
export default function PaymentCompletePage({ searchParams }: { searchParams: { status?: string } }) {
  if (searchParams.status === "failed") {
    return (
      <section className="container-x grid min-h-[60vh] place-items-center py-16">
        <div className="card w-full max-w-md p-8 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-maroon-50 text-maroon-800">
            <IconClose className="h-7 w-7" aria-hidden />
          </span>
          <h1 className="mt-5 font-display text-3xl text-ink-900">Payment didn&rsquo;t go through.</h1>
          <p className="mt-2 text-ink-700">No money was taken. You can try again from Project and Billing.</p>
          <Link href="/dashboard/project" className="btn-primary mt-6 justify-center">
            Go to Project and Billing
          </Link>
        </div>
      </section>
    );
  }
  return (
    <section className="container-x grid min-h-[60vh] place-items-center py-16">
      <div className="card w-full max-w-md p-8 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-maroon-800 text-cream-50">
          <IconCheck className="h-7 w-7" aria-hidden />
        </span>
        <h1 className="mt-5 font-display text-3xl text-ink-900">Payment sent.</h1>
        <p className="mt-2 text-ink-700">You can close this page. Your receipt is in My Profile under Project and Billing.</p>
        <Link href="/dashboard/project" className="btn-primary mt-6 justify-center">
          Go to Project and Billing
        </Link>
      </div>
    </section>
  );
}
