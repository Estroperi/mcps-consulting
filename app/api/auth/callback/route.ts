import { NextResponse } from "next/server";
import { getServerSupabase } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";
import { writeRoleCookie } from "@/lib/auth/role-cookie";
import { cookies } from "next/headers";
import { TERMS_COOKIE } from "@/lib/terms";

/**
 * Where Supabase's emailed links land — confirming a new account, and
 * resetting a password (next=/reset-password).
 *
 *   /api/auth/callback?code=xxx&next=/dashboard
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  // Only ever a path on this site. An absolute or protocol-relative next
  // would turn this route — now the landing point of every reset email —
  // into a way to bounce someone to another website.
  const asked = url.searchParams.get("next") ?? "/dashboard";
  const next = asked.startsWith("/") && !asked.startsWith("//") ? asked : "/dashboard";

  if (code) {
    const sb = getServerSupabase();
    if (sb) await sb.auth.exchangeCodeForSession(code);
    writeRoleCookie((await getCurrentUser())?.role ?? null);
    // A new session: the terms are asked for again (lib/terms.ts).
    cookies().set(TERMS_COOKIE, "", { path: "/", maxAge: 0 });
  }
  return NextResponse.redirect(new URL(next, url.origin));
}
