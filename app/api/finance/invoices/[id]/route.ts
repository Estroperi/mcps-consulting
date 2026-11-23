import { NextResponse } from "next/server";
import { z } from "zod";
import { Invoices, Audit, Notifications, Payments } from "@/lib/db/store";
import { requireFinance } from "@/lib/auth";
import { peso, pesoExact, formatDateShort, invoiceBalance } from "@/lib/finance";

export const runtime = "nodejs";

/**
 * Move an invoice along its lifecycle, or re-cut its payment plan.
 *
 * Unlike a ledger payment, an invoice legitimately changes state — it's
 * a claim on money, not a record of money received. Every move is logged.
 *
 * The plan is separately editable because terms get renegotiated after
 * an invoice goes out, and invoices raised before plans existed carry
 * none. The amount owed never changes here — only how it's carved up.
 */
const Body = z
  .object({
    status: z.enum(["draft", "sent", "paid", "void"]).optional(),
    installments: z
      .array(
        z.object({
          label: z.string().trim().min(1, "Name each instalment").max(80),
          amount: z.number().positive("Each instalment needs an amount").max(10_000_000),
          due_at: z
            .string()
            .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a due date for each instalment"),
        }),
      )
      .min(1)
      .max(24)
      .optional(),
  })
  .refine((b) => b.status !== undefined || b.installments !== undefined, {
    message: "Nothing to change",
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

  const before = await Invoices.byId(params.id);
  if (!before) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }

  /* ─── Re-cut the payment plan ─────────────────────────────────────── */
  if (parsed.data.installments) {
    if (before.status === "void") {
      return NextResponse.json(
        { ok: false, error: "That invoice is void — nothing is owed on it." },
        { status: 409 },
      );
    }

    // The plan carves up the invoice; it can't change what's owed. Off
    // by a peso and the balance would never reach zero.
    const scheduled = parsed.data.installments.reduce((s, t) => s + t.amount, 0);
    if (Math.round(scheduled * 100) !== Math.round(before.amount * 100)) {
      return NextResponse.json(
        {
          ok: false,
          error: `The instalments add up to ${pesoExact(scheduled)}, but ${before.number} totals ${pesoExact(before.amount)}.`,
        },
        { status: 400 },
      );
    }

    const replan = await Invoices.setInstallments(
      params.id,
      parsed.data.installments.map((t) => ({
        label: t.label,
        amount: t.amount,
        due_at: new Date(`${t.due_at}T00:00:00`).toISOString(),
      })),
    );
    if (!replan.ok) {
      return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
    }

    await Audit.log({
      actor_name: staff.name ?? staff.email,
      actor_email: staff.email,
      actor_role: staff.role,
      action: "invoice.status_changed",
      entity_kind: "invoice",
      entity_id: replan.invoice.id,
      summary: `${replan.invoice.number} re-planned from ${before.installments.length} instalment${before.installments.length === 1 ? "" : "s"} to ${replan.invoice.installments.length}. Total unchanged at ${peso(replan.invoice.amount)}.`,
      meta: {
        number: replan.invoice.number,
        lead_id: replan.invoice.lead_id,
        from: String(before.installments.length),
        to: String(replan.invoice.installments.length),
      },
    });

    // A re-cut plan can change whether the invoice is covered, so let
    // the ledger decide the status rather than leaving a stale one.
    await Invoices.settle(params.id);
    const fresh = await Invoices.byId(params.id);
    return NextResponse.json({ ok: true, invoice: fresh ?? replan.invoice });
  }

  /* ─── Move it along the lifecycle ─────────────────────────────────── */
  // Narrowed by the schema's refine: with no instalments, status is set.
  const status = parsed.data.status!;
  if (before.status === status) {
    return NextResponse.json({ ok: true, invoice: before });
  }

  const result = await Invoices.setStatus(params.id, status);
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
    summary: `${result.invoice.number} (${peso(result.invoice.amount)}) moved from ${before.status} to ${status}.`,
    // Only a settled invoice is money in; the rest are state changes.
    amount: status === "paid" ? result.invoice.amount : undefined,
    meta: {
      number: result.invoice.number,
      lead_id: result.invoice.lead_id,
      from: before.status,
      to: status,
    },
  });

  /**
   * Marking an invoice sent is the moment it becomes a claim on
   * somebody's money, so it's the moment they have to be told. Until
   * now the status moved and the customer was expected to notice a new
   * row on their billing page unprompted.
   *
   * Only on the draft → sent crossing: moving an already-sent invoice
   * back and forth shouldn't re-badger the client.
   */
  if (status === "sent" && before.status === "draft") {
    const bal = invoiceBalance(
      result.invoice,
      await Payments.listForInvoice(result.invoice.id),
    );
    const first = bal.next ?? bal.schedule[0];
    await Notifications.push({
      email: result.invoice.customer_email,
      kind: "payment_due",
      title: `Invoice ${result.invoice.number} — ${peso(result.invoice.amount)}`,
      body:
        bal.schedule.length > 1 && first
          ? `${result.invoice.lead_title}. Payable in ${bal.schedule.length} instalments — ${first.label}, ${peso(first.balance)}, due ${formatDateShort(first.due_at)}.`
          : `${result.invoice.lead_title}. Due ${formatDateShort(result.invoice.due_at)}. You can settle it online or view the invoice under My profile → Project and Billing.`,
      ref_kind: "invoice",
      ref_id: result.invoice.id,
      href: `/dashboard/invoices/${result.invoice.id}`,
    });
  }

  return NextResponse.json({ ok: true, invoice: result.invoice });
}
