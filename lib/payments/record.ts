import "server-only";
import { Invoices, Payments, Audit, Notifications, type Invoice, type Payment, type PaymentMethod } from "@/lib/db/store";
import { peso, invoiceBalance } from "@/lib/finance";

/**
 * Record a customer's payment against an invoice: the ledger row, the new
 * balance, the audit line and the customer's notification. Used by the
 * reference-number flow (/api/invoices/pay) and by Xendit checkout, so
 * both settle invoices the same way.
 */

export type Payer = { id: string; email: string; name?: string | null; role: string };

export type RecordResult =
  | { ok: true; payment: Payment; balance: number; settled: boolean; duplicate?: boolean }
  | { ok: false; status: number; error: string };

export async function recordInvoicePayment(input: {
  payer: Payer;
  invoice: Invoice;
  installment_id?: string;
  /** The amount actually received. Omitted: the tranche's balance. */
  amount?: number;
  method: PaymentMethod;
  reference: string;
  /** How it reads in the audit log, e.g. "GCash" or "GCash via Xendit". */
  via: string;
  notes?: string;
  /** Fixed id so a payment reported twice is only recorded once. */
  payment_id?: string;
  /** Shown as who cleared it; omitted = auto-verified. */
  recorded_by?: string;
}): Promise<RecordResult> {
  const { payer, invoice } = input;

  if (input.payment_id) {
    const already = await Payments.byId(input.payment_id).catch(() => null);
    if (already) return alreadyRecorded(already, invoice);
  }

  if (invoice.status === "void" || invoice.status === "draft") {
    return { ok: false, status: 409, error: "Nothing is payable on that invoice." };
  }
  const existing = await Payments.listForInvoice(invoice.id);
  const before = invoiceBalance(invoice, existing);
  if (before.balance <= 0) {
    return { ok: false, status: 409, error: "That invoice is already settled in full." };
  }
  const tranche = input.installment_id
    ? before.schedule.find((t) => t.id === input.installment_id)
    : before.next;
  if (!tranche || tranche.balance <= 0) {
    return { ok: false, status: 409, error: "That instalment is already paid." };
  }

  // Never more than is owed; the browser never chooses the number.
  const owed = Math.min(tranche.balance, before.balance);
  const amount = input.amount === undefined ? owed : Math.min(input.amount, before.balance);

  let payment: Payment;
  try {
    ({ payment } = await Payments.create({
      id: input.payment_id,
      user_id: payer.id,
      invoice_id: invoice.id,
      installment_id: tranche.id,
      amount,
      method: input.method,
      reference: input.reference,
      description: `${invoice.number} — ${tranche.label}`,
      notes: input.notes,
      payer_name: payer.name ?? invoice.customer_name,
      payer_email: payer.email,
      recorded_by: input.recorded_by,
      audit: "caller",
    }));
  } catch (e) {
    // Reported twice at the same moment: the other report recorded it.
    if (input.payment_id && (e as { code?: string })?.code === "23505") {
      const already = await Payments.byId(input.payment_id).catch(() => null);
      if (already) return alreadyRecorded(already, invoice);
    }
    throw e;
  }

  const after = await Invoices.settle(invoice.id);

  await Audit.log({
    actor_name: payer.name ?? payer.email,
    actor_email: payer.email,
    actor_role: payer.role as Parameters<typeof Audit.log>[0]["actor_role"],
    action: "payment.recorded",
    entity_kind: "payment",
    entity_id: payment.id,
    summary: `${input.via} payment of ${peso(amount)} cleared against ${invoice.number} (${tranche.label}). Balance now ${peso(after.balance)}.`,
    amount,
    meta: {
      reference: payment.reference,
      invoice: invoice.number,
      customer: invoice.customer_name,
      method: input.method,
      ...(input.notes ? { note: input.notes } : {}),
      balance: String(after.balance),
    },
  });

  await Notifications.push({
    user_id: payer.id,
    email: payer.email,
    kind: "payment_received",
    title: `Payment received — ${invoice.number}`,
    body: after.settled
      ? `${peso(amount)} received against ${invoice.number}. That settles it in full — your receipt is ready.`
      : `${peso(amount)} received against ${invoice.number}. Remaining balance: ${peso(after.balance)}.`,
    ref_kind: "payment",
    ref_id: payment.id,
    href: `/dashboard/receipts/${payment.id}`,
  });

  return { ok: true, payment, balance: after.balance, settled: after.settled };
}

async function alreadyRecorded(payment: Payment, invoice: Invoice): Promise<RecordResult> {
  const all = await Payments.listForInvoice(invoice.id).catch(() => [payment]);
  const b = invoiceBalance(invoice, all);
  return { ok: true, payment, balance: b.balance, settled: b.settled, duplicate: true };
}
