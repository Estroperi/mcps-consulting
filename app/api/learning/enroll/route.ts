import { NextResponse } from "next/server";
import { z } from "zod";
import { Enrollments } from "@/lib/db/store";
import { getServerSupabase } from "@/lib/supabase/server";
import { courses } from "@/data/courses";

const Body = z.object({
  course_id: z.string().min(1),
});

/**
 * Enroll the signed-in user in a course.
 *
 * - Free courses: enroll immediately.
 * - Premium courses: returns { ok: true, requiresPayment: true } so the
 *   client redirects to a future GCash/PayMaya checkout. Until that's
 *   wired, premium enrollment also lands here so the demo can complete.
 */
export async function POST(req: Request) {
  const json = await req.json().catch(() => ({}));
  const parsed = Body.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Invalid input" }, { status: 400 });
  }

  const course = courses.find((c) => c.id === parsed.data.course_id);
  if (!course) {
    return NextResponse.json({ ok: false, error: "Unknown course" }, { status: 404 });
  }

  const sb = getServerSupabase();
  const { data } = (await sb?.auth.getUser()) ?? { data: null };
  const user = data?.user;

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

  const result = await Enrollments.enroll(user.id, course.id);
  return NextResponse.json({
    ok: true,
    alreadyEnrolled: result.alreadyEnrolled,
    requiresPayment: course.tier === "premium",
  });
}

/** Check current enrollment status for a course. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const course_id = url.searchParams.get("course_id");
  if (!course_id) {
    return NextResponse.json({ ok: false, error: "course_id required" }, { status: 400 });
  }

  const sb = getServerSupabase();
  const { data } = (await sb?.auth.getUser()) ?? { data: null };
  const user = data?.user;
  if (!user) return NextResponse.json({ ok: true, enrolled: false });

  const list = await Enrollments.listForUser(user.id);
  return NextResponse.json({
    ok: true,
    enrolled: list.some((e) => e.course_id === course_id),
  });
}
