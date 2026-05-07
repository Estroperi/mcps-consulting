import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

/** Lightweight identity probe used by the AuthMenu and any client widget
 *  that needs to know who's signed in. Returns 200 always — `user` is null
 *  for guests so the client doesn't need to handle 401. */
export async function GET() {
  const user = await getCurrentUser();
  return NextResponse.json({ user }, { headers: { "cache-control": "no-store" } });
}
