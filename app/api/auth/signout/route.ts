import { NextResponse } from "next/server";
import { getServerSupabase } from "@/lib/supabase/server";
import { clearSessionCookie } from "@/lib/auth/session";
import { writeRoleCookie } from "@/lib/auth/role-cookie";
import { cookies } from "next/headers";
import { TERMS_COOKIE } from "@/lib/terms";

export async function POST(req: Request) {
  // Clear the Supabase session if configured
  const sb = getServerSupabase();
  if (sb) await sb.auth.signOut();

  // Always clear the demo session cookie too — harmless if it isn't set
  clearSessionCookie();
  // And the routing hint, so the public site opens again after signing out.
  writeRoleCookie(null);
  // The next log-in shows the terms again.
  cookies().set(TERMS_COOKIE, "", { path: "/", maxAge: 0 });

  return NextResponse.redirect(new URL("/", req.url), { status: 303 });
}
