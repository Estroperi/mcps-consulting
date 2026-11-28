import { NextResponse } from "next/server";
import { z } from "zod";
import QRCode from "qrcode";
import { requireUser } from "@/lib/auth";
import { Invoices, Payments } from "@/lib/db/store";
import { invoiceBalance } from "@/lib/finance";
import { createCheckout, xenditEnabled, xenditTestMode } from "@/lib/payments/xendit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({
  invoice_id: z.string().min(1),
  installment_id: z.string().min(1).optional(),
});

/**
 * POST /api/payments/xendit/checkout — open a Xendit checkout for the
 * next amount due on one of the customer's invoices. Returns the
 * checkout link and a QR of that link, so it can be opened on a phone.
 */
export async function POST(req: Request) {
  if (!xenditEnabled()) {
    return NextResponse.json({ ok: false, error: "Online payment isn't available." }, { status: 404 });
  }
  let user;
  try {
    user = await requireUser();
  } catch {
    return NextResponse.json({ ok: false, error: "Please log in first." }, { status: 401 });
  }
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });

  const invoice = await Invoices.byId(parsed.data.invoice_id);
  if (!invoice || invoice.customer_email.toLowerCase() !== user.email.toLowerCase()) {
    return NextResponse.json({ ok: false, error: "Invoice not found." }, { status: 404 });
  }
  if (invoice.status === "void" || invoice.status === "draft") {
    return NextResponse.json({ ok: false, error: "Nothing is payable on that invoice." }, { status: 409 });
  }
  const b = invoiceBalance(invoice, await Payments.listForInvoice(invoice.id));
  const tranche = parsed.data.installment_id ? b.schedule.find((t) => t.id === parsed.data.installment_id) : b.next;
  if (b.balance <= 0 || !tranche || tranche.balance <= 0) {
    return NextResponse.json({ ok: false, error: "That invoice is already paid." }, { status: 409 });
  }
  const amount = Math.min(tranche.balance, b.balance);

  try {
    const origin = new URL(req.url).origin;
    const x = await createCheckout({
      ref: { invoice: invoice.id, tranche: tranche.id, user: user.id },
      amount,
      description: `${invoice.number} — ${tranche.label} (MCPS Consulting)`,
      payer_email: user.email,
      return_url: `${origin}/payment-complete`,
    });
    const qr = await QRCode.toDataURL(x.invoice_url, { margin: 1, width: 360, color: { dark: "#2a1414", light: "#ffffff" } });
    return NextResponse.json({ ok: true, id: x.id, url: x.invoice_url, qr, amount, test: xenditTestMode() });
  } catch (e) {
    // The technical reason goes to the server log, not to the customer.
    console.error("Xendit checkout failed:", e instanceof Error ? e.message : e);
    return NextResponse.json(
      { ok: false, error: "Online payment isn't available right now. Please try again later, or pay in cash or by bank deposit to our accountant." },
      { status: 502 },
    );
  }
}
