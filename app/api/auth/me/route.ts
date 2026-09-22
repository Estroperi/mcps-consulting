import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { writeRoleCookie } from "@/lib/auth/role-cookie";

/** Lightweight identity probe used by the AuthMenu and any client widget
 *  that needs to know who's signed in. Returns 200 always — `user` is null
 *  for guests so the client doesn't need to handle 401.
 *
 *  It also keeps the role hint that middleware.ts routes on in step with
 *  the real session — set when someone is signed in, cleared when not.
 *  See lib/auth/role-cookie.ts. */
export async function GET() {
  const user = await getCurrentUser();
  writeRoleCookie(user?.role ?? null);
  return NextResponse.json({ user }, { headers: { "cache-control": "no-store" } });
}
