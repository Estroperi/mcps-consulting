import { NextResponse } from "next/server";
import { z } from "zod";
import { composeReply } from "@/lib/clairea/engine";
import { openEvents } from "@/lib/events-live";

const Body = z.object({
  message: z.string().min(1).max(2000),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "clairea"]),
        text: z.string(),
      }),
    )
    .max(20)
    .optional(),
});

/**
 * Clairéa server endpoint.
 *
 * The widget posts here, receives a structured reply (text + CTA +
 * recommendation cards + follow-up chips). Today this is fully driven by
 * the rule engine in `lib/clairea/engine.ts`, which is grounded in the
 * current site state (courses, posts, FAQ knowledge).
 *
 * To upgrade to an LLM later: when ANTHROPIC_API_KEY is set, call the
 * Anthropic Messages API here. Pass the rule reply as the safety-net /
 * grounding context, and ask the model to refine the wording. Always
 * keep the rule recommendations attached so links remain accurate.
 */
export async function POST(req: Request) {
  const json = await req.json().catch(() => ({}));
  const parsed = Body.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Invalid input" },
      { status: 400 },
    );
  }

  // The events open right now — posted from the console included — so a
  // question about webinars is answered from what customers can register for.
  const events = await openEvents().catch(() => undefined);
  const reply = composeReply(parsed.data.message, { events });
  return NextResponse.json({ ok: true, reply });
}
