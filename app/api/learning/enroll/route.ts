import { NextResponse } from "next/server";
import { z } from "zod";
import { Enrollments, Payments, Notifications } from "@/lib/db/store";
import { getCurrentUser } from "@/lib/auth";
import { courses } from "@/data/courses";

const PaymentInput = z.object({
  method: z.enum(["gcash", "maya"]),
  // GCash/Maya reference numbers are short alphanumeric strings.
  reference: z
    .string()
    .trim()
    .min(6, "Enter the reference number from your receipt")
    .max(40)
    .regex(/^[A-Za-z0-9-]+$/, "Reference can only contain letters and numbers"),
});

const Body = z.object({
  course_id: z.string().min(1),
  payment: PaymentInput.optional(),
});

/**
 * Enroll the signed-in user in a course.
 *
 * - Free courses: enroll immediately.
 * - Premium courses: require a payment block ({ method, reference }). We
 *   record a *pending* payment and create the enrollment so the course
 *   shows up in the dashboard, but access stays flagged "under review"
 *   until an admin verifies the payment in /admin/payments.
 */
export async function POST(req: Request) {
  const json = await req.json().catch(() => ({}));
  const parsed = Body.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 },
    );
  }

  const course = courses.find((c) => c.id === parsed.data.course_id);
  if (!course) {
    return NextResponse.json({ ok: false, error: "Unknown course" }, { status: 404 });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      {
        ok: false,
        error: "Sign in to enroll",
        redirect: `/login?next=/learning-hub/${course.id}`,
      },
      { status: 401 },
    );
  }

  const isPremium = course.tier === "premium";

  // Premium courses must arrive with payment details.
  if (isPremium && !parsed.data.payment) {
    return NextResponse.json(
      { ok: false, error: "Payment details required for this course" },
      { status: 400 },
    );
  }

  let payment = null;
  if (isPremium && parsed.data.payment) {
    const created = await Payments.create({
      user_id: user.id,
      course_id: course.id,
      amount: course.price ?? 0,
      method: parsed.data.payment.method,
      reference: parsed.data.payment.reference,
      description: course.title,
      payer_name: user.name,
      payer_email: user.email,
    });
    payment = created.payment;

    // Drop a heads-up into the admin notification feed so verification
    // doesn't depend on someone refreshing the Payments page.
    await Notifications.push({
      kind: "payment_due",
      title: `Payment to verify — ${course.title}`,
      body: `${user.name ?? user.email} submitted ${parsed.data.payment.method.toUpperCase()} ref ${payment.reference} for ₱${(course.price ?? 0).toLocaleString()}.`,
      ref_kind: "payment",
      ref_id: payment.id,
      href: "/admin/payments",
    });
  }

  const result = await Enrollments.enroll(user.id, course.id);
  return NextResponse.json({
    ok: true,
    alreadyEnrolled: result.alreadyEnrolled,
    requiresPayment: isPremium,
    paymentStatus: payment?.status ?? (isPremium ? "pending" : null),
    payment,
  });
}

/** Check current enrollment + payment status for a course. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const course_id = url.searchParams.get("course_id");
  if (!course_id) {
    return NextResponse.json({ ok: false, error: "course_id required" }, { status: 400 });
  }

  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: true, enrolled: false, paymentStatus: null });

  const [list, payment] = await Promise.all([
    Enrollments.listForUser(user.id),
    Payments.latestForCourse(user.id, course_id),
  ]);

  return NextResponse.json({
    ok: true,
    enrolled: list.some((e) => e.course_id === course_id),
    paymentStatus: payment?.status ?? null,
  });
}
