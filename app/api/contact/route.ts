import { NextResponse } from "next/server";
import { z } from "zod";
import { Contact } from "@/lib/db/store";

const Body = z.object({
  reason: z.enum(["consult", "training", "speaking", "media", "other"]),
  name: z.string().min(1).max(120),
  email: z.string().email(),
  message: z.string().min(1).max(4000),
  /**
   * Present only when Clairéa escalated. Bounded on every axis — this
   * arrives from the browser, so a caller could otherwise post an
   * arbitrarily large "transcript" straight into the database.
   */
  ai_context: z
    .object({
      question: z.string().min(1).max(2000),
      reply: z.string().max(4000),
      transcript: z
        .array(
          z.object({
            role: z.enum(["user", "clairea"]),
            text: z.string().max(2000),
          }),
        )
        .max(20),
    })
    .optional(),
});

export async function POST(req: Request) {
  const json = await req.json().catch(() => ({}));
  const parsed = Body.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Invalid input", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  try {
    const { ai_context, ...fields } = parsed.data;
    const result = await Contact.create({
      ...fields,
      source: ai_context ? "clairea" : "site",
      // Stamped server-side: a client-supplied timestamp on an audit-ish
      // record is a claim, not a fact.
      ai_context: ai_context
        ? { ...ai_context, escalated_at: new Date().toISOString() }
        : null,
    });
    return NextResponse.json({ ok: true, id: result.id });
  } catch (err) {
    console.error("contact error", err);
    return NextResponse.json(
      { ok: false, error: "Could not save your message" },
      { status: 500 },
    );
  }
}
