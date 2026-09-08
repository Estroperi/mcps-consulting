import { NextResponse } from "next/server";
import { z } from "zod";
import { Courses, Audit } from "@/lib/db/store";
import { getCurrentUser, canAccessAdmin } from "@/lib/auth";

export const runtime = "nodejs";

const Body = z.object({ title: z.string().max(150).default("") });

const REASON: Record<string, string> = {
  published:
    "This course is published. Learners are enrolled against it, so its lessons can no longer be changed.",
  not_found: "That course no longer exists.",
};

/** Add a page to a course. */
export async function POST(req: Request, ctx: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!canAccessAdmin(user)) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  const json = await req.json().catch(() => ({}));
  const parsed = Body.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid" }, { status: 400 });
  }

  const result = await Courses.addLesson(ctx.params.id, parsed.data.title);
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.reason, message: REASON[result.reason] },
      { status: result.reason === "not_found" ? 404 : 409 },
    );
  }

  await Audit.log({
    actor_name: user!.name ?? user!.email,
    actor_email: user!.email,
    actor_role: user!.role,
    action: "course.material_added",
    entity_kind: "course",
    entity_id: ctx.params.id,
    summary: `Added a lesson to a draft course.`,
    meta: { lesson_id: result.lesson.id },
  });

  return NextResponse.json({ ok: true, lesson: result.lesson });
}
