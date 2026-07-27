import { NextResponse } from "next/server";
import { z } from "zod";
import { Invoices, Audit } from "@/lib/db/store";
import { requireFinance } from "@/lib/auth";
import { peso } from "@/lib/finance";

export const runtime = "nodejs";

/**
 * Move an invoice along its lifecycle: draft → sent → paid, or void.
 *
 * Unlike a ledger payment, an invoice legitimately changes state — it's
 * a claim on money, not a record of money received. Every move is logged.
 */
const Body = z.object({
  status: z.enum(["draft", "sent", "paid", "void"]),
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
    return NextResponse.json({ ok: false, error: "Invalid status" }, { status: 400 });
  }

  const before = await Invoices.byId(params.id);
  if (!before) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }
  if (before.status === parsed.data.status) {
    return NextResponse.json({ ok: true, invoice: before });
  }

  const result = await Invoices.setStatus(params.id, parsed.data.status);
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }

  await Audit.log({
    actor_name: staff.name ?? staff.email,
    actor_email: staff.email,
    actor_role: staff.role,
    action: "invoice.status_changed",
    entity_kind: "invoice",
    entity_id: result.invoice.id,
    summary: `${result.invoice.number} (${peso(result.invoice.amount)}) moved from ${before.status} to ${parsed.data.status}.`,
    // Only a settled invoice is money in; the rest are state changes.
    amount: parsed.data.status === "paid" ? result.invoice.amount : undefined,
    meta: {
      number: result.invoice.number,
      lead_id: result.invoice.lead_id,
      from: before.status,
      to: parsed.data.status,
    },
  });

  return NextResponse.json({ ok: true, invoice: result.invoice });
}
