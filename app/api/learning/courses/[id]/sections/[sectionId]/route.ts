import { Courses } from "@/lib/db/store";
import { getCurrentUser } from "@/lib/auth";
import { canOpenCourse } from "@/lib/learning/access";

export const runtime = "nodejs";

/**
 * GET /api/learning/courses/[id]/sections/[sectionId] — a file inside a
 * lesson (a video, a worksheet, a slide deck), for a learner.
 *
 * Only for someone the course is open to (lib/learning/access.ts: shared
 * through their project and, if synchronous, opened with a session code),
 * only for a published course, and only for a section that belongs to it.
 * The Consultant's console has its own route under /api/admin.
 */
export async function GET(_req: Request, ctx: { params: { id: string; sectionId: string } }) {
  const user = await getCurrentUser();
  if (!user) return new Response("Please log in.", { status: 401 });

  const course = await Courses.byId(ctx.params.id);
  const belongs = course?.lessons.some((l) =>
    l.sections.some((s) => s.id === ctx.params.sectionId && s.type === "file"),
  );
  if (!course || !course.published || !belongs) return new Response("Not found", { status: 404 });
  if (!(await canOpenCourse(user.email, course.id))) {
    return new Response("This course isn't open to your account.", { status: 403 });
  }

  const file = await Courses.sectionFile(ctx.params.sectionId);
  if (!file) return new Response("Not found", { status: 404 });

  const bytes = Buffer.from(file.base64, "base64");
  return new Response(bytes, {
    headers: {
      "Content-Type": file.type,
      "Content-Disposition": `inline; filename="${file.name.replace(/"/g, "")}"`,
      "Content-Length": String(bytes.length),
      "Cache-Control": "private, max-age=300",
    },
  });
}
