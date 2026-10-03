import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { ProjectAccess } from "@/lib/db/store";
import { findCourse } from "@/lib/catalog";

export const runtime = "nodejs";

const Body = z.object({
  /** The projects this course should be connected to — the rest are disconnected. */
  leadIds: z.array(z.string().min(1)).max(200),
});

/**
 * POST /api/admin/courses/[id]/access — "Sync Access & Update Project".
 *
 * Connects the course to exactly the chosen companies' projects among the
 * active ones the admin is offered. It then shows under each project's
 * Connected Courses, and everyone on those rosters can open it in the
 * Learning Hub.
 */
export async function POST(req: Request, { params }: { params: { id: string } }) {
  let staff;
  try {
    staff = await requireAdmin();
  } catch (err) {
    const unauthenticated = (err as Error).message === "UNAUTHENTICATED";
    return NextResponse.json(
      { ok: false, error: unauthenticated ? "Sign in required" : "Forbidden" },
      { status: unauthenticated ? 401 : 403 },
    );
  }

  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Invalid input" }, { status: 400 });
  }

  const course = await findCourse(params.id);
  if (!course) {
    return NextResponse.json({ ok: false, error: "Course not found" }, { status: 404 });
  }

  // Only ongoing projects are offered, so only they are changed.
  const active = (await ProjectAccess.projects()).filter((p) => p.status === "active").map((p) => p.id);
  const unknown = parsed.data.leadIds.filter((id) => !active.includes(id));
  if (unknown.length > 0) {
    return NextResponse.json(
      { ok: false, error: "One of those projects isn't ongoing any more. Reload and try again." },
      { status: 409 },
    );
  }

  const result = await ProjectAccess.syncCourse({
    course_id: course.id,
    among: active,
    selected: parsed.data.leadIds,
    granted_by: staff.name ?? staff.email,
  });
  if (!result.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: "Course access can't be saved yet: run migration 025 in the Supabase SQL editor first.",
      },
      { status: 503 },
    );
  }
  return NextResponse.json({ ok: true });
}
