import { NextResponse } from "next/server";
import { z } from "zod";
import { Invoices, PaymentChannels } from "@/lib/db/store";
import { recordInvoicePayment } from "@/lib/payments/record";
import { requireUser } from "@/lib/auth";
import { methodLabel } from "@/lib/finance";

export const runtime = "nodejs";

/**
 * Settle an engagement invoice through the payment gateway.
 *
 * The customer-side counterpart to the finance encoder: same ledger,
 * same balance arithmetic, same receipt — the only difference is who
 * witnessed the money. Paying here clears immediately and updates the
 * invoice balance without anyone keying anything in, which is the whole
 * point of offering the online rail.
 */

const Body = z.object({
  invoice_id: z.string().min(1),
  installment_id: z.string().min(1).optional(),
  /** Which of MCPS's accounts they paid into (Finance → Payment methods). */
  channel_id: z.string().trim().min(1).max(60).optional(),
  method: z.enum(["gcash", "maya"]).optional(),
  reference: z
    .string()
    .trim()
    .min(6, "Enter the reference number from your receipt")
    .max(40)
    .regex(/^[A-Za-z0-9-]+$/, "Reference can only contain letters, numbers and dashes"),
});

export async function POST(req: Request) {
  let user;
  try {
    user = await requireUser();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Sign in to pay an invoice" },
      { status: 401 },
    );
  }

  const json = await req.json().catch(() => ({}));
  const parsed = Body.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 },
    );
  }

  // The account they paid into decides the method; it has to be one MCPS
  // still accepts payments on.
  const channel = parsed.data.channel_id
    ? await PaymentChannels.byId(parsed.data.channel_id)
    : null;
  if (parsed.data.channel_id && (!channel || !channel.enabled)) {
    return NextResponse.json(
      { ok: false, error: "That payment method is no longer offered. Close this and pick another." },
      { status: 409 },
    );
  }
  const method = channel?.kind ?? parsed.data.method;
  if (!method) {
    return NextResponse.json({ ok: false, error: "Pick how you paid" }, { status: 400 });
  }
  const via = channel ? channel.label : methodLabel(method);

  const invoice = await Invoices.byId(parsed.data.invoice_id);
  // Same 404 for "doesn't exist" and "isn't yours" — an invoice number
  // shouldn't be probeable from a signed-in account.
  if (
    !invoice ||
    invoice.customer_email.toLowerCase() !== user.email.toLowerCase()
  ) {
    return NextResponse.json({ ok: false, error: "Invoice not found" }, { status: 404 });
  }
  const result = await recordInvoicePayment({
    payer: { id: user.id, email: user.email, name: user.name, role: user.role },
    invoice,
    installment_id: parsed.data.installment_id,
    method,
    reference: parsed.data.reference,
    via,
    notes: channel ? `Paid into ${channel.label} ${channel.account_number}` : undefined,
  });
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
  }

  return NextResponse.json({
    ok: true,
    payment_id: result.payment.id,
    amount: result.payment.amount,
    balance: result.balance,
    settled: result.settled,
    receipt_href: `/dashboard/receipts/${result.payment.id}`,
  });
}
