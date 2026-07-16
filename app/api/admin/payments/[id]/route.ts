import { NextResponse } from "next/server";
import { z } from "zod";
import { Payments, Notifications } from "@/lib/db/store";
import { requireAdmin } from "@/lib/auth";

const Body = z.object({
  status: z.enum(["pending", "verified", "rejected", "refunded"]),
});

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  const json = await req.json().catch(() => ({}));
  const parsed = Body.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Invalid input", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const result = await Payments.setStatus(
    params.id,
    parsed.data.status,
    admin.name ?? admin.email,
  );
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }

  const p = result.payment;

  // Notify the customer when the decision is meaningful.
  if (parsed.data.status === "verified") {
    await Notifications.push({
      user_id: p.user_id,
      email: p.payer_email,
      kind: "payment_received",
      title: "Payment verified — access unlocked",
      body: `${p.description ?? "Your purchase"} is now fully unlocked. Enjoy!`,
      ref_kind: "payment",
      ref_id: p.id,
      href: "/dashboard",
    });
  } else if (parsed.data.status === "rejected") {
    await Notifications.push({
      user_id: p.user_id,
      email: p.payer_email,
      kind: "payment_due",
      title: "We couldn't verify your payment",
      body: `We couldn't match reference ${p.reference}. Please double-check and re-submit.`,
      ref_kind: "payment",
      ref_id: p.id,
      href: `/learning-hub/${p.course_id ?? ""}`,
    });
  }

  return NextResponse.json({ ok: true, payment: p });
}
