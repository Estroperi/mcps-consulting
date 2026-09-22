import { NextResponse } from "next/server";
import { getServerSupabase } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";
import { writeRoleCookie } from "@/lib/auth/role-cookie";

/**
 * Magic-link & OAuth callback for Supabase Auth.
 *
 *   /api/auth/callback?code=xxx&next=/dashboard
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const next = url.searchParams.get("next") ?? "/dashboard";

  if (code) {
    const sb = getServerSupabase();
    if (sb) await sb.auth.exchangeCodeForSession(code);
    writeRoleCookie((await getCurrentUser())?.role ?? null);
  }
  return NextResponse.redirect(new URL(next, url.origin));
}
