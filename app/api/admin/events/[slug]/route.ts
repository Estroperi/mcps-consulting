import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { ConsoleEvents, EventRegistrations } from "@/lib/db/store";
import { findEvent } from "@/lib/events-live";

export const runtime = "nodejs";

/**
 * DELETE /api/admin/events/[slug] — take down an event the admin posted.
 *
 * Only console events, and only while nobody has registered: once people
 * hold a seat, deleting the event would take their registration with it
 * without telling them. The seeded sessions in data/events.ts can't be
 * deleted from here at all.
 */
export async function DELETE(_req: Request, { params }: { params: { slug: string } }) {
  try {
    await requireAdmin();
  } catch (err) {
    const unauthenticated = (err as Error).message === "UNAUTHENTICATED";
    return NextResponse.json(
      { ok: false, error: unauthenticated ? "Sign in required" : "Forbidden" },
      { status: unauthenticated ? 401 : 403 },
    );
  }

  const event = await findEvent(params.slug);
  if (!event) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }
  if (!event.console) {
    return NextResponse.json(
      { ok: false, error: "This is one of the site's built-in events and can't be deleted here." },
      { status: 409 },
    );
  }
  const registered = await EventRegistrations.countForEvent(event.slug);
  if (registered > 0) {
    return NextResponse.json(
      {
        ok: false,
        error: `${registered} ${registered === 1 ? "person has" : "people have"} registered, so this event can't be deleted.`,
      },
      { status: 409 },
    );
  }

  const result = await ConsoleEvents.remove(event.slug);
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
