import { NextResponse } from "next/server";
import { z } from "zod";
import { Invoices, ProjectLeads, Audit, docLabel } from "@/lib/db/store";
import { requireFinance } from "@/lib/auth";
import { peso, pesoExact } from "@/lib/finance";
import { billing } from "@/lib/site";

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
        // Hours can be fractional — a 1.5-hour advisory call is normal.
        quantity: z.number().positive().max(10_000),
        unit_amount: z.number().nonnegative().max(10_000_000),
        unit: z.enum(["item", "hour"]).optional(),
      }),
    )
    .min(1, "Add at least one line item")
    .max(20),
  /** Whether this invoice carries VAT, and at what rate. */
  vat: z.boolean().optional(),
  /** Omit for "due in full on due_at". */
  installments: z
    .array(
      z.object({
        label: z.string().trim().min(1, "Name each instalment").max(80),
        amount: z.number().positive("Each instalment needs an amount").max(10_000_000),
        due_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a due date for each instalment"),
      }),
    )
    .min(1)
    .max(24)
    .optional(),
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

  // VAT status comes from config, not the browser — the client only
  // says whether this particular invoice is taxable.
  const vat_rate =
    parsed.data.vat && billing.vatRegistered ? billing.vatRate : 0;

  const subtotal = parsed.data.items.reduce(
    (sum, it) => sum + it.quantity * it.unit_amount,
    0,
  );
  // Must match Invoices.create exactly, or the plan would be checked
  // against a total the invoice never had.
  const total = Math.round(subtotal * (1 + vat_rate));

  // The plan has to add up to what's being billed — tax included, since
  // that's what the customer actually pays — or the balance would never
  // reach zero. Checked here rather than trusted from the form.
  const plan = parsed.data.installments;
  if (plan) {
    const scheduled = plan.reduce((sum, s) => sum + s.amount, 0);
    if (Math.round(scheduled * 100) !== Math.round(total * 100)) {
      return NextResponse.json(
        {
          ok: false,
          error: `The instalments add up to ${pesoExact(scheduled)}, but the invoice totals ${pesoExact(total)}${vat_rate > 0 ? " including VAT" : ""}.`,
        },
        { status: 400 },
      );
    }
  }

  // Bill against the signed contract when one is on file — that's the
  // paper trail the amount came from.
  const contract = lead.docs.find((d) => docLabel(d) === "contract");

  const { invoice } = await Invoices.create({
    lead,
    items: parsed.data.items,
    due_at: new Date(`${parsed.data.due_at}T00:00:00`).toISOString(),
    installments: plan?.map((s) => ({
      label: s.label,
      amount: s.amount,
      due_at: new Date(`${s.due_at}T00:00:00`).toISOString(),
    })),
    contract_doc_id: contract?.id ?? null,
    vat_rate,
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
    summary:
      invoice.installments.length > 1
        ? `Raised ${invoice.number} for ${peso(invoice.amount)} against ${lead.title}, payable in ${invoice.installments.length} instalments.`
        : `Raised ${invoice.number} for ${peso(invoice.amount)} against ${lead.title}.`,
    amount: invoice.amount,
    meta: {
      number: invoice.number,
      lead_id: lead.id,
      customer: lead.customerName,
      line_items: String(invoice.items.length),
      installments: String(invoice.installments.length),
      contract: contract?.name ?? "none on file",
    },
  });

  return NextResponse.json({ ok: true, invoice });
}
