import { NextResponse } from "next/server";
import { z } from "zod";
import { Invoices, ProjectLeads, Audit } from "@/lib/db/store";
import { requireFinance } from "@/lib/auth";
import { peso } from "@/lib/finance";

export const runtime = "nodejs";

/**
 * Raise an invoice against a project lead.
 *
 * Only active leads can be invoiced — billing a draft or archived
 * engagement is almost always a mistake, and the UI hides the form for
 * those, so the server enforces the same rule rather than trusting it.
 */

const Body = z.object({
  lead_id: z.string().min(1),
  due_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a due date"),
  notes: z.string().max(2000).optional(),
  items: z
    .array(
      z.object({
        description: z.string().trim().min(1, "Each line needs a description").max(200),
        quantity: z.number().int().positive().max(10_000),
        unit_amount: z.number().nonnegative().max(10_000_000),
      }),
    )
    .min(1, "Add at least one line item")
    .max(20),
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

  const lead = await ProjectLeads.byId(parsed.data.lead_id);
  if (!lead) {
    return NextResponse.json({ ok: false, error: "Lead not found" }, { status: 404 });
  }
  if (lead.status !== "active") {
    return NextResponse.json(
      { ok: false, error: "Only active engagements can be invoiced." },
      { status: 409 },
    );
  }

  const { invoice } = await Invoices.create({
    lead,
    items: parsed.data.items,
    due_at: new Date(`${parsed.data.due_at}T00:00:00`).toISOString(),
    notes: parsed.data.notes,
    created_by: staff.name ?? staff.email,
  });

  await Audit.log({
    actor_name: staff.name ?? staff.email,
    actor_email: staff.email,
    actor_role: staff.role,
    action: "invoice.created",
    entity_kind: "invoice",
    entity_id: invoice.id,
    summary: `Raised ${invoice.number} for ${peso(invoice.amount)} against ${lead.title}.`,
    amount: invoice.amount,
    meta: {
      number: invoice.number,
      lead_id: lead.id,
      customer: lead.customerName,
      line_items: String(invoice.items.length),
    },
  });

  return NextResponse.json({ ok: true, invoice });
}
