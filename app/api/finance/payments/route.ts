import { NextResponse } from "next/server";
import { z } from "zod";
import { Invoices, Payments, Audit, Notifications } from "@/lib/db/store";
import { requireFinance } from "@/lib/auth";
import { peso, invoiceBalance } from "@/lib/finance";

export const runtime = "nodejs";

/**
 * Encode a payment the gateway never saw.
 *
 * Cash handed over at a session, a bank transfer spotted on the
 * statement — money that's real but has no webhook behind it. Finance
 * keys it in here and it lands in the same ledger as checkout money, so
 * the invoice balance, the receipt and the reports all move together
 * instead of the accountant keeping a side list.
 *
 * Online payments do *not* come through here: the customer's own route
 * records those. This one is finance-only by design.
 */

const Body = z.object({
  invoice_id: z.string().min(1),
  /** Which tranche the money is against; omitted applies it oldest-first. */
  installment_id: z.string().min(1).optional(),
  amount: z.number().positive("Enter the amount received").max(10_000_000),
  method: z.enum(["cash", "bank_transfer"]),
  /**
   * The bank reference for a transfer. Cash takes none: its OR number is
   * made here (client, 28 November 2026 — "make the system generate it").
   */
  reference: z
    .string()
    .trim()
    .max(40)
    .regex(/^[A-Za-z0-9-]*$/, "Reference can only contain letters, numbers and dashes")
    .optional(),
  /** When the money actually changed hands. Defaults to now. */
  received_on: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick the date it was received")
    .optional(),
  notes: z.string().max(2000).optional(),
});

export async function POST(req: Request) {
  let staff;
  try {
    staff = await requireFinance();
  } catch (err) {
    const unauthenticated = (err as Error).message === "UNAUTHENTICATED";
    return NextResponse.json(
      { ok: false, error: unauthenticated ? "Sign in required" : "Forbidden" },
      { status: unauthenticated ? 401 : 403 },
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
  if (parsed.data.method === "bank_transfer" && (parsed.data.reference ?? "").length < 3) {
    return NextResponse.json(
      { ok: false, error: "Enter the bank reference number." },
      { status: 400 },
    );
  }

  const invoice = await Invoices.byId(parsed.data.invoice_id);
  if (!invoice) {
    return NextResponse.json({ ok: false, error: "Invoice not found" }, { status: 404 });
  }
  if (invoice.status === "void") {
    return NextResponse.json(
      { ok: false, error: "That invoice is void — nothing is owed on it." },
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
  // Overpaying is nearly always a typo, and the ledger is immutable —
  // easier to refuse it than to unpick it later.
  if (parsed.data.amount > before.balance) {
    return NextResponse.json(
      {
        ok: false,
        error: `That's more than the ${peso(before.balance)} outstanding on ${invoice.number}.`,
      },
      { status: 400 },
    );
  }

  const tranche = parsed.data.installment_id
    ? before.schedule.find((t) => t.id === parsed.data.installment_id)
    : undefined;
  if (parsed.data.installment_id && !tranche) {
    return NextResponse.json(
      { ok: false, error: "That instalment isn't on this invoice." },
      { status: 400 },
    );
  }

  const received_at = parsed.data.received_on
    ? new Date(`${parsed.data.received_on}T12:00:00`).toISOString()
    : new Date().toISOString();

  // Cash: the next OR number in the year's series, OR-YYYY-NNNN, one
  // past the highest already issued. Two encodes at the same moment can
  // pick the same number, so a duplicate is retried with the next one.
  const cash = parsed.data.method === "cash";
  let orSeq = cash ? await nextOrSeq(received_at) : 0;
  const year = Number(received_at.slice(0, 4));
  const create = (reference: string) =>
    Payments.create({
      invoice_id: invoice.id,
      installment_id: tranche?.id ?? null,
      amount: parsed.data.amount,
      method: parsed.data.method,
      reference,
    description: tranche
      ? `${invoice.number} — ${tranche.label}`
      : `${invoice.number} — payment received`,
    payer_name: invoice.customer_name,
    payer_email: invoice.customer_email,
    notes: parsed.data.notes,
    recorded_by: staff.name ?? staff.email,
      received_at,
      // Logged below with the invoice and resulting balance attached.
      audit: "caller",
    });
  let created;
  for (let attempt = 0; ; attempt++) {
    try {
      created = await create(cash ? orNumber(year, orSeq) : parsed.data.reference!);
      break;
    } catch (err) {
      if (cash && attempt < 3 && String((err as { code?: unknown }).code) === "23505") {
        orSeq += 1;
        continue;
      }
      throw err;
    }
  }
  const { payment } = created;

  // Recompute from the ledger rather than from what we just added, so
  // the status can never claim more than the payments support.
  const after = await Invoices.settle(invoice.id);

  const methodLabel = parsed.data.method === "cash" ? "Cash" : "Bank transfer";
  await Audit.log({
    actor_name: staff.name ?? staff.email,
    actor_email: staff.email,
    actor_role: staff.role,
    action: "payment.encoded",
    entity_kind: "payment",
    entity_id: payment.id,
    summary: `${methodLabel} of ${peso(payment.amount)} encoded against ${invoice.number}${
      tranche ? ` (${tranche.label})` : ""
    }. Balance now ${peso(after.balance)}.`,
    amount: payment.amount,
    meta: {
      reference: payment.reference,
      invoice: invoice.number,
      customer: invoice.customer_name,
      method: parsed.data.method,
      balance: String(after.balance),
    },
  });

  // The customer sees the same OR or bank number that is on the receipt.
  await Notifications.push({
    email: invoice.customer_email,
    kind: "payment_received",
    title: `${methodLabel} payment recorded — ${invoice.number}`,
    body: after.settled
      ? `We've recorded ${peso(payment.amount)} against ${invoice.number}. That settles it in full — thank you.`
      : `We've recorded ${peso(payment.amount)} against ${invoice.number}. Remaining balance: ${peso(after.balance)}.`,
    ref_kind: "invoice",
    ref_id: invoice.id,
    href: "/dashboard/project",
  });

  return NextResponse.json({
    ok: true,
    payment,
    paid: after.paid,
    balance: after.balance,
    settled: after.settled,
  });
}

/** OR-2026-0007: the year and a four-digit running number. */
function orNumber(year: number, seq: number): string {
  return `OR-${year}-${String(seq).padStart(4, "0")}`;
}

/** One past the highest OR number already issued in that year. */
async function nextOrSeq(at: string): Promise<number> {
  const year = at.slice(0, 4);
  const pattern = new RegExp(`^OR-${year}-(\\d+)$`);
  const all = await Payments.listAll();
  let max = 0;
  for (const p of all) {
    const m = pattern.exec(p.reference ?? "");
    if (m) max = Math.max(max, Number(m[1]));
  }
  return max + 1;
}
