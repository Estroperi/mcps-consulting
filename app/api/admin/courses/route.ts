import { NextResponse } from "next/server";
import { z } from "zod";
import { Courses, Audit } from "@/lib/db/store";
import { getCurrentUser, canAccessAdmin } from "@/lib/auth";

export const runtime = "nodejs";

/**
 * Course authoring.
 *
 * Admin only — deliberately not canEditLeads, and certainly not finance.
 * The catalog is what the firm teaches; an accountant has no more
 * business writing it than an admin has raising invoices.
 */
const Body = z.object({
  title: z.string().min(3).max(120),
  tagline: z.string().max(240).default(""),
  category: z.string().max(60).default(""),
  tier: z.enum(["free", "premium"]),
  /** Asynchronous (self-paced) or synchronous (opens with a session code). */
  delivery: z.enum(["async", "sync"]).default("async"),
  level: z.string().max(40).default(""),
  duration: z.string().max(40).default(""),
  price: z.number().int().min(0).max(10_000_000).nullable().optional(),
  instructor: z.string().max(120).default(""),
  highlights: z.array(z.string().max(200)).max(12).default([]),
  // The Learning Hub card's picture as the form previews it: an image
  // under 3 MB, read into a data URL (about 4 MB once encoded).
  coverImage: z
    .string()
    .max(4_500_000)
    .regex(/^data:image\/[\w.+-]+;base64,/)
    .nullable()
    .optional(),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!canAccessAdmin(user)) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  const json = await req.json().catch(() => ({}));
  const parsed = Body.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid" }, { status: 400 });
  }

  const result = await Courses.create({
    ...parsed.data,
    createdBy: user!.name ?? user!.email,
  });

  if (!result.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: result.reason,
        message:
          result.reason === "duplicate"
            ? "A course with that title already exists."
            : "That title can't be turned into a web address.",
      },
      { status: 409 },
    );
  }

  await Audit.log({
    actor_name: user!.name ?? user!.email,
    actor_email: user!.email,
    actor_role: user!.role,
    action: "course.created",
    entity_kind: "course",
    entity_id: result.course.id,
    summary: `Created the draft course “${result.course.title}”.`,
    meta: { tier: result.course.tier },
  });

  return NextResponse.json({ ok: true, course: result.course });
}

export async function GET() {
  const user = await getCurrentUser();
  if (!canAccessAdmin(user)) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }
  return NextResponse.json({ ok: true, courses: await Courses.list() });
}
