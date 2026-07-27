import { NextResponse } from "next/server";
import { z } from "zod";
import { Payments, Notifications, Audit } from "@/lib/db/store";
import { requireFinance } from "@/lib/auth";
import { peso } from "@/lib/finance";

/**
 * Finance console write endpoint.
 *
 * Checkout auto-verifies every payment, so there is no approve/reject
 * here. What remains are the two things a human legitimately does after
 * the money has landed:
 *
 *   refund — an accounting reversal, always with a reason
 *   note   — annotate the record for the books
 *
 * Both are appended to the audit log. Since nothing gates the money any
 * more, that log is the control: it's the record of who touched what.
 */

const Body = z
  .object({
    action: z.enum(["refund", "note"]),
    /** Required for a refund; optional when only saving a note. */
    reason: z.string().max(2000).optional(),
    notes: z.string().max(2000).optional(),
  })
  .refine((b) => b.action !== "refund" || (b.reason?.trim().length ?? 0) >= 4, {
    message: "A refund needs a reason",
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

  const { action, reason, notes } = parsed.data;
  const actor = staff.name ?? staff.email;

  const before = await Payments.byId(params.id);
  if (!before) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }

  /* ─── Note only ────────────────────────────────────────────────────── */
  if (action === "note") {
    const result = await Payments.setNotes(params.id, notes ?? "");
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
    }
    await Audit.log({
      actor_name: actor,
      actor_email: staff.email,
      actor_role: staff.role,
      action: "payment.note_added",
      entity_kind: "payment",
      entity_id: params.id,
      summary: `Annotated ${before.reference} (${peso(before.amount)}).`,
      meta: { reference: before.reference, note: (notes ?? "").slice(0, 200) },
    });
    return NextResponse.json({ ok: true, payment: result.payment });
  }

  /* ─── Refund ───────────────────────────────────────────────────────── */
  if (before.status === "refunded") {
    return NextResponse.json(
      { ok: false, error: "This payment is already refunded." },
      { status: 409 },
    );
  }

  const result = await Payments.setStatus(
    params.id,
    "refunded",
    actor,
    reason,
  );
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }

  const p = result.payment;

  await Audit.log({
    actor_name: actor,
    actor_email: staff.email,
    actor_role: staff.role,
    action: "payment.refunded",
    entity_kind: "payment",
    entity_id: p.id,
    summary: `Refunded ${peso(p.amount)} to ${p.payer_name ?? "the payer"}.`,
    // Negative, so the log's money column reads as a reversal.
    amount: -p.amount,
    meta: { reference: p.reference, reason: reason ?? "" },
  });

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
