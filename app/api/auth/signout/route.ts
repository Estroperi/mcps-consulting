import { NextResponse } from "next/server";
import { getServerSupabase } from "@/lib/supabase/server";
import { clearSessionCookie } from "@/lib/auth/session";

export async function POST(req: Request) {
  // Clear the Supabase session if configured
  const sb = getServerSupabase();
  if (sb) await sb.auth.signOut();

  // Always clear the demo session cookie too — harmless if it isn't set
  clearSessionCookie();

  return NextResponse.redirect(new URL("/", req.url), { status: 303 });
}
