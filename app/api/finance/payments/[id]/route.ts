import { NextResponse } from "next/server";
import { z } from "zod";
import { Payments, Audit } from "@/lib/db/store";
import { requireFinance } from "@/lib/auth";
import { peso } from "@/lib/finance";

/**
 * Finance console write endpoint.
 *
 * The ledger is immutable: checkout auto-verifies a payment and nothing
 * afterwards changes its status — no approve, no reject, no refund.
 * The only write is an internal note, and it's appended to the audit
 * log so corrections are recorded rather than applied by rewriting
 * history.
 */

const Body = z.object({
  action: z.literal("note"),
  notes: z.string().max(2000),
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
      {
        ok: false,
        error:
          "Only an internal note can be updated — payment status is immutable.",
      },
      { status: 400 },
    );
  }

  const before = await Payments.byId(params.id);
  if (!before) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }

  const result = await Payments.setNotes(params.id, parsed.data.notes);
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }

  await Audit.log({
    actor_name: staff.name ?? staff.email,
    actor_email: staff.email,
    actor_role: staff.role,
    action: "payment.note_added",
    entity_kind: "payment",
    entity_id: params.id,
    summary: `Annotated ${before.reference} (${peso(before.amount)}).`,
    meta: {
      reference: before.reference,
      note: parsed.data.notes.slice(0, 200),
    },
  });

  return NextResponse.json({ ok: true, payment: result.payment });
}

/** Single-transaction read. */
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
