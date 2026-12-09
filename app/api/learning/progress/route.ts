import { NextResponse } from "next/server";
import { z } from "zod";
import { Courses, Enrollments } from "@/lib/db/store";
import { lessonQuestions } from "@/lib/learning/reader";
import { getCurrentUser } from "@/lib/auth";
import { findCourse } from "@/lib/catalog";
import { canOpenCourse } from "@/lib/learning/access";
import { lessonTitlesFor } from "@/lib/learning/lessons";

const Body = z.object({
  course_id: z.string().min(1),
  lesson: z.string().min(1).max(300),
  done: z.boolean(),
  /** The learner's answer to each question in the lesson: section id → option id. */
  answers: z.record(z.string().max(100), z.string().max(100)).optional(),
});

/**
 * POST /api/learning/progress — tick a lesson done, or untick it.
 *
 * Progress is the lessons done as a percentage of the course. It is what
 * the admin reads in a project's Team Roster (the client's review of
 * 4 October 2026), and what the customer's Courses tab shows. Only someone
 * the course is shared with can record it, and only against the course's
 * own lessons.
 */
export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Invalid input" }, { status: 400 });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Sign in to track your progress" }, { status: 401 });
  }

  const course = await findCourse(parsed.data.course_id);
  if (!course) {
    return NextResponse.json({ ok: false, error: "Unknown course" }, { status: 404 });
  }
  if (!(await canOpenCourse(user.email, course.id))) {
    return NextResponse.json(
      { ok: false, error: "This course isn't shared with your account." },
      { status: 403 },
    );
  }

  const all = lessonTitlesFor(course);
  if (!all.includes(parsed.data.lesson)) {
    return NextResponse.json({ ok: false, error: "That lesson isn't part of this course." }, { status: 400 });
  }

  // A lesson with questions counts as done only once every one of them has
  // been answered correctly; the answers come with the request and are
  // checked here, so the button can't be skipped by calling this directly.
  if (parsed.data.done && course.managed) {
    const managed = await Courses.byId(course.id).catch(() => null);
    const questions = managed ? lessonQuestions(managed, parsed.data.lesson) : [];
    const given = parsed.data.answers ?? {};
    const wrong = questions.filter((q) => !q.correct.has(given[q.sectionId] ?? ""));
    if (wrong.length) {
      return NextResponse.json(
        {
          ok: false,
          error: `Answer ${questions.length === 1 ? "the question" : `all ${questions.length} questions`} in this lesson correctly first.`,
        },
        { status: 400 },
      );
    }
  }

  const result = await Enrollments.markLesson({
    user_id: user.id,
    course_id: course.id,
    lesson: parsed.data.lesson,
    done: parsed.data.done,
    all,
  });
  if (!result.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: "Progress can't be saved yet: run migration 026 in the Supabase SQL editor first.",
      },
      { status: 503 },
    );
  }
  return NextResponse.json({ ok: true, completed: result.completed, progress: result.progress });
}
