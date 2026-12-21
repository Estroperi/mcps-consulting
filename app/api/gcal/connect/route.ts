import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { requireAdmin } from "@/lib/auth";
import { consentUrl, gcalConfigured } from "@/lib/gcal/google";
import { connectionsAvailable } from "@/lib/gcal/connections";

export const dynamic = "force-dynamic";

/**
 * GET /api/gcal/connect — send a consultant to Google's consent screen.
 * A random state is kept in a short-lived httpOnly cookie and checked on
 * the way back, so nobody can link their calendar to someone else's account.
 */
export async function GET(req: Request) {
  const origin = new URL(req.url).origin;
  const back = (q: string) => NextResponse.redirect(`${origin}/admin/manage-profile?gcal=${q}`);
  try {
    await requireAdmin();
  } catch {
    return NextResponse.redirect(`${origin}/login`);
  }
  if (!gcalConfigured() || !connectionsAvailable()) return back("not-set-up");

  const state = randomBytes(24).toString("base64url");
  const res = NextResponse.redirect(consentUrl(origin, state));
  res.cookies.set("gcal_state", state, {
    httpOnly: true,
    secure: origin.startsWith("https://"),
    sameSite: "lax",
    path: "/api/gcal",
    maxAge: 600,
  });
  return res;
}
