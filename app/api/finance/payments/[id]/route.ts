import { NextResponse } from "next/server";
import { z } from "zod";
import { Payments, Notifications } from "@/lib/db/store";
import { requireFinance } from "@/lib/auth";
import { peso } from "@/lib/finance";

/**
 * Finance console write endpoint.
 *
 * Mirrors /api/admin/payments/[id] but is gated on `requireFinance`, so
 * the accountant can action money without holding admin rights. Accepts
 * a status change, a note, or both in one call — the reconciliation UI
 * submits "reject + reason" as a single action.
 */

const Body = z
  .object({
    status: z.enum(["pending", "verified", "rejected", "refunded"]).optional(),
    notes: z.string().max(2000).optional(),
  })
  .refine((b) => b.status !== undefined || b.notes !== undefined, {
    message: "Nothing to update",
  });

export async function PATCH(
  req: Request,
  { params }: { params: { id: string } },
) {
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

  const { status, notes } = parsed.data;
  const actor = staff.name ?? staff.email;

  const before = await Payments.byId(params.id);
  if (!before) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }

  const result = status
    ? await Payments.setStatus(params.id, status, actor, notes)
    : await Payments.setNotes(params.id, notes ?? "");

  if (!result.ok) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }

  const p = result.payment;

  // Only notify when the decision actually changed — re-saving a note on
  // an already-verified payment must not re-spam the customer.
  const changed = status !== undefined && status !== before.status;

  if (changed && status === "verified") {
    await Notifications.push({
      user_id: p.user_id,
      email: p.payer_email,
      kind: "payment_received",
      title: "Payment verified — access unlocked",
      body: `${p.description ?? "Your purchase"} (${peso(p.amount)}) is confirmed. Enjoy!`,
      ref_kind: "payment",
      ref_id: p.id,
      href: "/dashboard",
    });
  } else if (changed && status === "rejected") {
    await Notifications.push({
      user_id: p.user_id,
      email: p.payer_email,
      kind: "payment_due",
      title: "We couldn't verify your payment",
      body:
        p.notes?.trim() ||
        `We couldn't match reference ${p.reference}. Please double-check and re-submit.`,
      ref_kind: "payment",
      ref_id: p.id,
      href: p.course_id ? `/learning-hub/${p.course_id}` : "/dashboard",
    });
  } else if (changed && status === "refunded") {
    await Notifications.push({
      user_id: p.user_id,
      email: p.payer_email,
      kind: "payment_due",
      title: "Refund processed",
      body: `${peso(p.amount)} for ${p.description ?? "your purchase"} has been refunded to your ${p.method === "maya" ? "Maya" : "GCash"} account.`,
      ref_kind: "payment",
      ref_id: p.id,
      href: "/dashboard",
    });
  }

  return NextResponse.json({ ok: true, payment: p });
}

/** Single-transaction read, used by the detail drawer. */
export async function GET(
  _req: Request,
  { params }: { params: { id: string } },
) {
  try {
    await requireFinance();
  } catch {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  const payment = await Payments.byId(params.id);
  if (!payment) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true, payment });
}
