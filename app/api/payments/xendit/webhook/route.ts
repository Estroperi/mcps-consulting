import { NextResponse } from "next/server";
import { webhookTokenOk, xenditEnabled } from "@/lib/payments/xendit";
import { confirmCheckout } from "@/lib/payments/xendit-confirm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/payments/xendit/webhook — Xendit's "invoice paid" callback
 * (set in Xendit → Settings → Webhooks → Invoices). Records the payment
 * even if the customer closed the page. The x-callback-token must match
 * XENDIT_WEBHOOK_TOKEN, and the payment is still re-checked with Xendit.
 */
export async function POST(req: Request) {
  if (!xenditEnabled() || !process.env.XENDIT_WEBHOOK_TOKEN) {
    return NextResponse.json({ ok: false, error: "Not set up." }, { status: 503 });
  }
  if (!webhookTokenOk(req.headers.get("x-callback-token"))) {
    return NextResponse.json({ ok: false, error: "Invalid token." }, { status: 401 });
  }
  const body = (await req.json().catch(() => ({}))) as { id?: unknown };
  const id = typeof body.id === "string" ? body.id : "";
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(id)) {
    // Xendit's "Test" button sends sample data; answer OK so it shows green.
    return NextResponse.json({ ok: true, ignored: true });
  }
  try {
    const r = await confirmCheckout(id);
    return NextResponse.json({ ok: true, state: r.state });
  } catch {
    // Unknown id (e.g. Xendit's sample payload): nothing to record.
    return NextResponse.json({ ok: true, ignored: true });
  }
}
