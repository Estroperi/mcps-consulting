import { NextResponse } from "next/server";

export const runtime = "nodejs";

/**
 * Closed: customers no longer type a reference number to pay an invoice
 * (client, 28 November 2026). An invoice is paid one of two ways:
 *
 *   online         Xendit checkout (/api/payments/xendit/checkout); Xendit
 *                  confirms the money itself, through its webhook.
 *   cash or bank   the accountant records it (/api/finance/payments) and
 *                  the system issues the OR number.
 *
 * Kept as a route so an old page still open in someone's browser gets a
 * clear answer instead of a 404.
 */
export async function POST() {
  return NextResponse.json(
    {
      ok: false,
      error:
        "Pay online with Xendit, or pay in cash or by bank deposit to our accountant, who will record it.",
    },
    { status: 410 },
  );
}
