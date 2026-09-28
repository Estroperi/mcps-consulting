import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { ConsoleEvents } from "@/lib/db/store";
import { events as seeded } from "@/data/events";
import { manilaInstant } from "@/lib/time/manila";

export const runtime = "nodejs";

/** A pubmat the browser has already shrunk: JPEG, PNG or WebP, at most ~1.5 MB. */
const COVER = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const MAX_COVER_CHARS = 2_000_000;

const Body = z.object({
  title: z.string().trim().min(1, "Give the event a title").max(140),
  tagline: z.string().trim().min(1, "Add a tagline").max(240),
  description: z.string().trim().min(1, "Add a description").max(6000),
  /** "YYYY-MM-DDTHH:MM" from the form's date-and-time field, in Manila time. */
  starts_at: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Pick a start date and time"),
  duration_minutes: z.number().int().min(15, "At least 15 minutes").max(600, "At most 10 hours"),
  location: z.string().trim().min(1, "Add where it happens").max(160),
  capacity: z.number().int().min(1).max(100_000).nullable(),
  host: z.string().trim().min(1, "Add the host").max(120),
  cover: z.string().max(MAX_COVER_CHARS, "The pubmat is too large").regex(COVER, "The pubmat must be a JPG, PNG or WebP image").nullable(),
});

/**
 * POST /api/admin/events — post an event from the console.
 *
 * It goes live on /events the moment this returns, and customers can
 * register straight away. It used to be a form that only pretended to
 * save. See ConsoleEvents in lib/db/store.ts.
 */
export async function POST(req: Request) {
  let staff;
  try {
    staff = await requireAdmin();
  } catch (err) {
    const unauthenticated = (err as Error).message === "UNAUTHENTICATED";
    return NextResponse.json(
      { ok: false, error: unauthenticated ? "Sign in required" : "Forbidden" },
      { status: unauthenticated ? 401 : 403 },
    );
  }

  const json = await req.json().catch(() => ({}));
  const parsed = Body.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 },
    );
  }
  const input = parsed.data;

  // The time typed into the form is Manila's, whatever the server's clock.
  const [day, time] = input.starts_at.split("T");
  const startsAt = manilaInstant(day!, time!);
  if (!startsAt) {
    return NextResponse.json({ ok: false, error: "Pick a start date and time" }, { status: 400 });
  }
  if (startsAt.getTime() <= Date.now()) {
    return NextResponse.json(
      { ok: false, error: "That start time has already passed — pick a later one." },
      { status: 400 },
    );
  }

  const result = await ConsoleEvents.create({
    title: input.title,
    tagline: input.tagline,
    description: input.description,
    starts_at: startsAt.toISOString(),
    duration_minutes: input.duration_minutes,
    location: input.location,
    capacity: input.capacity,
    host: input.host,
    cover: input.cover,
    created_by: staff.name ?? staff.email,
    reserved: seeded.map((e) => e.slug),
  });

  if (!result.ok) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Events can't be saved yet: the events table isn't in the database. Run migration 024 in the Supabase SQL editor, then post again.",
      },
      { status: 503 },
    );
  }
  return NextResponse.json({ ok: true, slug: result.slug });
}
