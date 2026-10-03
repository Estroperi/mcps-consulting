import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { ProjectAccess } from "@/lib/db/store";

export const runtime = "nodejs";

const Body = z.object({
  name: z.string().trim().min(1, "Enter the participant's name").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email address").max(200),
});

/**
 * POST /api/admin/project-leads/[id]/participants — add one of the
 * client's employees to the project's roster. They can open the project's
 * connected courses once they sign in with this email.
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
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 },
    );
  }

  const project = (await ProjectAccess.projects()).find((p) => p.id === params.id);
  if (!project) {
    return NextResponse.json({ ok: false, error: "Project not found" }, { status: 404 });
  }

  const result = await ProjectAccess.addParticipant({
    lead_id: project.id,
    name: parsed.data.name,
    email: parsed.data.email,
    added_by: staff.name ?? staff.email,
  });
  if (!result.ok) {
    return NextResponse.json(
      {
        ok: false,
        error:
          result.reason === "duplicate"
            ? "That email is already on this project's roster."
            : "Rosters can't be saved yet: run migration 025 in the Supabase SQL editor first.",
      },
      { status: result.reason === "duplicate" ? 409 : 503 },
    );
  }
  return NextResponse.json({ ok: true, participant: result.participant });
}
