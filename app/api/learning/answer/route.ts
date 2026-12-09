import { NextResponse } from "next/server";
import { z } from "zod";
import { Courses } from "@/lib/db/store";
import { getCurrentUser } from "@/lib/auth";
import { findCourse } from "@/lib/catalog";
import { canOpenCourse } from "@/lib/learning/access";
import { isRightAnswer } from "@/lib/learning/reader";

const Body = z.object({
  course_id: z.string().min(1),
  section_id: z.string().min(1),
  option_id: z.string().min(1),
});

/**
 * POST /api/learning/answer — is this the right answer to a lesson's
 * question? The learner's page doesn't carry the answers (so they can't be
 * read from it); this says right or wrong, and never which one is right.
 */
export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ ok: false, error: "Invalid input" }, { status: 400 });

  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: false, error: "Log in to answer" }, { status: 401 });

  const course = await findCourse(parsed.data.course_id);
  if (!course?.managed) return NextResponse.json({ ok: false, error: "Unknown course" }, { status: 404 });
  if (!(await canOpenCourse(user.email, course.id))) {
    return NextResponse.json({ ok: false, error: "This course isn't shared with your account." }, { status: 403 });
  }

  const managed = await Courses.byId(course.id).catch(() => null);
  const right = managed ? isRightAnswer(managed, parsed.data.section_id, parsed.data.option_id) : null;
  if (right === null) return NextResponse.json({ ok: false, error: "That question isn't part of this course." }, { status: 400 });
  return NextResponse.json({ ok: true, correct: right });
}
