import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { xenditEnabled } from "@/lib/payments/xendit";
import { confirmCheckout } from "@/lib/payments/xendit-confirm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/payments/xendit/status?id=… — has this checkout been paid?
 * Asks Xendit, and records the payment the first time it is. The pay
 * screen polls this, so paying on a phone updates the laptop.
 */
export async function GET(req: Request) {
  if (!xenditEnabled()) return NextResponse.json({ ok: false, error: "Not available." }, { status: 404 });
  let user;
  try {
    user = await requireUser();
  } catch {
    return NextResponse.json({ ok: false, error: "Please log in first." }, { status: 401 });
  }
  const id = new URL(req.url).searchParams.get("id");
  if (!id || !/^[A-Za-z0-9_-]{6,64}$/.test(id)) {
    return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
  }
  try {
    const { ref: _ref, ...state } = await confirmCheckout(id, { onlyFor: user.id });
    void _ref;
    return NextResponse.json({ ok: true, ...state });
  } catch {
    return NextResponse.json({ ok: true, state: "pending" });
  }
}
