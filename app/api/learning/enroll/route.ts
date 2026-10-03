import { NextResponse } from "next/server";
import { z } from "zod";
import { Enrollments } from "@/lib/db/store";
import { getCurrentUser } from "@/lib/auth";
import { findCourse } from "@/lib/catalog";
import { canOpenCourse } from "@/lib/learning/access";

const Body = z.object({
  course_id: z.string().min(1),
});

/**
 * Start a course: record the signed-in person's enrolment, which their
 * progress hangs off.
 *
 * Courses are no longer sold (the client's review of 3 October 2026). A
 * course opens for someone on the roster of an active project it is
 * connected to, or that project's customer — see lib/learning/access.ts —
 * and for nobody else, whatever they send. A payment block from an older
 * page is ignored.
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

  // The seeded courses and anything published from the console alike.
  const course = await findCourse(parsed.data.course_id);
  if (!course) {
    return NextResponse.json({ ok: false, error: "Unknown course" }, { status: 404 });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      {
        ok: false,
        error: "Sign in to start this course",
        redirect: `/login?next=/learning-hub/${course.id}`,
      },
      { status: 401 },
    );
  }

  if (!(await canOpenCourse(user.email, course.id))) {
    return NextResponse.json(
      {
        ok: false,
        error: "This course is shared with the teams of companies working with Coach Tina, and isn't open to your account.",
      },
      { status: 403 },
    );
  }

  const result = await Enrollments.enroll(user.id, course.id);
  return NextResponse.json({ ok: true, alreadyEnrolled: result.alreadyEnrolled });
}

/** Whether the signed-in person has started a course. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const course_id = url.searchParams.get("course_id");
  if (!course_id) {
    return NextResponse.json({ ok: false, error: "course_id required" }, { status: 400 });
  }

  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: true, enrolled: false });

  const list = await Enrollments.listForUser(user.id);
  return NextResponse.json({ ok: true, enrolled: list.some((e) => e.course_id === course_id) });
}
