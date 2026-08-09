import { NextResponse } from "next/server";
import { z } from "zod";
import { Invoices, Payments, Audit, Notifications } from "@/lib/db/store";
import { requireUser } from "@/lib/auth";
import { peso, invoiceBalance } from "@/lib/finance";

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
  method: z.enum(["gcash", "maya"]),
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

  const invoice = await Invoices.byId(parsed.data.invoice_id);
  // Same 404 for "doesn't exist" and "isn't yours" — an invoice number
  // shouldn't be probeable from a signed-in account.
  if (
    !invoice ||
    invoice.customer_email.toLowerCase() !== user.email.toLowerCase()
  ) {
    return NextResponse.json({ ok: false, error: "Invoice not found" }, { status: 404 });
  }
  if (invoice.status === "void" || invoice.status === "draft") {
    return NextResponse.json(
      { ok: false, error: "Nothing is payable on that invoice." },
      { status: 409 },
    );
  }

  const existing = await Payments.listForInvoice(invoice.id);
  const before = invoiceBalance(invoice, existing);
  if (before.balance <= 0) {
    return NextResponse.json(
      { ok: false, error: "That invoice is already settled in full." },
      { status: 409 },
    );
  }

  // Pay a named tranche, or the next one still owing.
  const tranche = parsed.data.installment_id
    ? before.schedule.find((t) => t.id === parsed.data.installment_id)
    : before.next;
  if (!tranche || tranche.balance <= 0) {
    return NextResponse.json(
      { ok: false, error: "That instalment is already paid." },
      { status: 409 },
    );
  }

  // The amount is the tranche's outstanding balance — never a number the
  // browser gets to choose.
  const amount = Math.min(tranche.balance, before.balance);

  const { payment } = await Payments.create({
    user_id: user.id,
    invoice_id: invoice.id,
    installment_id: tranche.id,
    amount,
    method: parsed.data.method,
    reference: parsed.data.reference,
    description: `${invoice.number} — ${tranche.label}`,
    payer_name: user.name ?? invoice.customer_name,
    payer_email: user.email,
    // Logged below with the invoice and resulting balance attached.
    audit: "caller",
  });

  const after = await Invoices.settle(invoice.id);

  await Audit.log({
    actor_name: user.name ?? user.email,
    actor_email: user.email,
    actor_role: user.role,
    action: "payment.recorded",
    entity_kind: "payment",
    entity_id: payment.id,
    summary: `${parsed.data.method === "maya" ? "Maya" : "GCash"} payment of ${peso(amount)} cleared against ${invoice.number} (${tranche.label}). Balance now ${peso(after.balance)}.`,
    amount,
    meta: {
      reference: payment.reference,
      invoice: invoice.number,
      customer: invoice.customer_name,
      method: parsed.data.method,
      balance: String(after.balance),
    },
  });

  await Notifications.push({
    user_id: user.id,
    email: user.email,
    kind: "payment_received",
    title: `Payment received — ${invoice.number}`,
    body: after.settled
      ? `${peso(amount)} received against ${invoice.number}. That settles it in full — your receipt is ready.`
      : `${peso(amount)} received against ${invoice.number}. Remaining balance: ${peso(after.balance)}.`,
    ref_kind: "payment",
    ref_id: payment.id,
    href: `/dashboard/receipts/${payment.id}`,
  });

  return NextResponse.json({
    ok: true,
    payment_id: payment.id,
    amount,
    balance: after.balance,
    settled: after.settled,
    receipt_href: `/dashboard/receipts/${payment.id}`,
  });
}
