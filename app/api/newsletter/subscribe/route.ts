import { NextResponse } from "next/server";

/**
 * Retired. The platform no longer collects email addresses from the
 * public site, so there is nothing for this endpoint to accept.
 *
 * Kept as a 410 rather than deleted so anything still calling it gets a
 * clear answer instead of a 404 that reads like a routing bug. Existing
 * subscriber records are untouched and remain readable in
 * /admin/subscribers.
 */
export async function POST() {
  return NextResponse.json(
    {
      ok: false,
      error: "Newsletter subscription has been discontinued.",
    },
    { status: 410 },
  );
}
