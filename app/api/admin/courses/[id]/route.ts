import { NextResponse } from "next/server";
import { z } from "zod";
import { Courses, Audit } from "@/lib/db/store";
import { getCurrentUser, canAccessAdmin } from "@/lib/auth";

export const runtime = "nodejs";

/**
 * Edit, publish or delete one course.
 *
 * The publish lock lives in the store and is repeated here only to give
 * the console something to say. The rule itself: a draft belongs to its
 * author, a published course belongs to the people who enrolled in it.
 */
const Body = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("update"),
    patch: z.object({
      title: z.string().min(3).max(120).optional(),
      tagline: z.string().max(240).optional(),
      category: z.string().max(60).optional(),
      tier: z.enum(["free", "premium"]).optional(),
      level: z.string().max(40).optional(),
      duration: z.string().max(40).optional(),
      price: z.number().int().min(0).max(10_000_000).nullable().optional(),
      instructor: z.string().max(120).optional(),
      highlights: z.array(z.string().max(200)).max(12).optional(),
    }),
  }),
  z.object({ action: z.literal("publish") }),
  /** Asynchronous or synchronous — allowed on a published course too. */
  z.object({ action: z.literal("delivery"), delivery: z.enum(["async", "sync"]) }),
]);

const REASON: Record<string, string> = {
  published:
    "This course is published. Learners are enrolled against it, so it can no longer be edited or deleted — you can still add material.",
  no_material:
    "Add at least one lesson with something in it before publishing. An empty course in the catalog is a thing people can buy and open to nothing.",
  already_published: "This course is already published.",
  not_found: "That course no longer exists.",
};

export async function PATCH(req: Request, ctx: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!canAccessAdmin(user)) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  const json = await req.json().catch(() => ({}));
  const parsed = Body.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid" }, { status: 400 });
  }

  // How a course opens can change at any time — the built-in courses
  // included — since it doesn't touch what learners are working through.
  if (parsed.data.action === "delivery") {
    const result = await Courses.setDelivery(ctx.params.id, parsed.data.delivery);
    if (!result.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: result.reason,
          message:
            result.reason === "needs_migration"
              ? "Course delivery needs migration 031 — run the latest SQL file in Supabase first."
              : REASON.not_found,
        },
        { status: result.reason === "needs_migration" ? 409 : 404 },
      );
    }
    return NextResponse.json({ ok: true, delivery: parsed.data.delivery });
  }

  const course = await Courses.byId(ctx.params.id);
  if (!course) {
    return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  }

  if (parsed.data.action === "update") {
    const result = await Courses.update(ctx.params.id, parsed.data.patch);
    if (!result.ok) {
      return NextResponse.json(
        { ok: false, error: result.reason, message: REASON[result.reason] },
        { status: 409 },
      );
    }
    return NextResponse.json({ ok: true });
  }

  const result = await Courses.publish(ctx.params.id);
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.reason, message: REASON[result.reason] },
      { status: 409 },
    );
  }

  // Logged because it is irreversible. "Who published this, and when"
  // has to be answerable afterwards — there is no unpublish to undo it.
  await Audit.log({
    actor_name: user!.name ?? user!.email,
    actor_email: user!.email,
    actor_role: user!.role,
    action: "course.published",
    entity_kind: "course",
    entity_id: course.id,
    summary:
      `Published “${course.title}” with ${course.lessons.length} ` +
      `${course.lessons.length === 1 ? "lesson" : "lessons"}.`,
    meta: {
      lessons: String(course.lessons.length),
      sections: String(
        course.lessons.reduce((n, l) => n + l.sections.length, 0),
      ),
      tier: course.tier,
    },
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, ctx: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!canAccessAdmin(user)) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  const course = await Courses.byId(ctx.params.id);
  if (!course) {
    return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  }

  const result = await Courses.remove(ctx.params.id);
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.reason, message: REASON[result.reason] },
      { status: 409 },
    );
  }

  await Audit.log({
    actor_name: user!.name ?? user!.email,
    actor_email: user!.email,
    actor_role: user!.role,
    action: "course.deleted",
    entity_kind: "course",
    entity_id: course.id,
    summary: `Deleted the draft course “${course.title}”.`,
  });

  return NextResponse.json({ ok: true });
}
