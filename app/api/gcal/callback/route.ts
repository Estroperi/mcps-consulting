import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { requireAdmin } from "@/lib/auth";
import { exchangeCode } from "@/lib/gcal/google";
import { CalendarConnections } from "@/lib/gcal/connections";
import { forgetBusyCache } from "@/lib/gcal/schedule";

export const dynamic = "force-dynamic";

/** GET /api/gcal/callback — Google sends the consultant back here. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = url.origin;
  const back = (q: string) => {
    const res = NextResponse.redirect(`${origin}/admin/manage-profile?gcal=${q}`);
    res.cookies.set("gcal_state", "", { path: "/api/gcal", maxAge: 0 });
    return res;
  };

  let user;
  try {
    user = await requireAdmin();
  } catch {
    return NextResponse.redirect(`${origin}/login`);
  }

  if (url.searchParams.get("error")) return back("cancelled");
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state || state !== cookies().get("gcal_state")?.value) return back("expired");

  try {
    const t = await exchangeCode(code, origin);
    await CalendarConnections.save({
      user_id: user.id,
      user_email: user.email,
      user_name: user.name ?? null,
      google_email: t.googleEmail,
      refresh_token: t.refreshToken,
    });
    forgetBusyCache();
    return back("connected");
  } catch (e) {
    const msg = (e as Error).message;
    if (msg === "MISSING_SCOPES") return back("missing-scopes");
    console.error("[gcal] connect failed:", msg);
    return back(/calendar_connections/.test(msg) ? "no-table" : "failed");
  }
}
