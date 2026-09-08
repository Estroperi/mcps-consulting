import { NextResponse } from "next/server";
import { ProjectLeads } from "@/lib/db/store";
import { getCurrentUser, canManageLeads } from "@/lib/auth";

export const runtime = "nodejs";

/**
 * The id of the first session in a lead's plan.
 *
 * Exists for the create form, which sets a plan and then wants to book
 * its opening session. Meeting ids are minted server-side, so the client
 * has no way to name that row without asking — and guessing at an id
 * format would break the moment the format changed.
 */
export async function GET(_req: Request, ctx: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!canManageLeads(user)) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  const lead = await ProjectLeads.byId(ctx.params.id);
  if (!lead) {
    return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  }

  const first = [...lead.meetings].sort((a, b) => a.seq - b.seq)[0];
  return NextResponse.json({
    ok: true,
    meetingId: first?.id ?? null,
  });
}
