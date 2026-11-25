import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { CourseRatings } from "@/lib/db/store";
import { certificateFor } from "@/lib/learning/certificate";

export const dynamic = "force-dynamic";

const Body = z.object({
  rating: z.number().int().min(1, "Pick 1 to 5 stars.").max(5, "Pick 1 to 5 stars."),
  recommend: z.enum(["yes", "maybe", "no"]).nullable().optional(),
  comment: z.string().trim().max(1000, "Keep the comment under 1,000 characters.").optional(),
});

/**
 * POST /api/learning/courses/[id]/feedback — rate a course you finished.
 * Only a customer who has completed every lesson (the same check as the
 * e-certificate) can rate it; rating again replaces the earlier one.
 */
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: false, error: "Please log in first." }, { status: 401 });
  if (user.role !== "client") {
    return NextResponse.json({ ok: false, error: "Only learners can rate a course." }, { status: 403 });
  }
  const cert = await certificateFor(user, params.id).catch(() => null);
  if (!cert) {
    return NextResponse.json({ ok: false, error: "Finish every lesson first, then rate the course." }, { status: 409 });
  }

  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message ?? "Please check your rating." }, { status: 400 });
  }

  try {
    const saved = await CourseRatings.save({
      course_id: cert.courseId,
      user_id: user.id,
      name: cert.name,
      rating: parsed.data.rating,
      recommend: parsed.data.recommend ?? null,
      comment: parsed.data.comment ?? "",
    });
    return NextResponse.json({ ok: true, rating: saved });
  } catch {
    return NextResponse.json({ ok: false, error: "Couldn't save your rating. Please try again." }, { status: 500 });
  }
}
