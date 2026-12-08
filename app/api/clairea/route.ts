import { NextResponse } from "next/server";
import { z } from "zod";
import { composeReply, type ClaireaReply } from "@/lib/clairea/engine";
import { answerWithClaude } from "@/lib/clairea/chat-ai";
import { openEvents } from "@/lib/events-live";
import { isAiEnabled } from "@/lib/db/store";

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
 * The rule engine (lib/clairea/engine.ts) always answers first: it picks
 * the links, cards and follow-up chips from the site's own data. When the
 * Consultant's AI switch is on and ANTHROPIC_API_KEY is set, Claude then
 * writes the answer text from the same facts (lib/clairea/chat-ai.ts).
 * If Claude fails or is off, the rule answer is sent as it is.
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
  const rule = composeReply(parsed.data.message, { events });

  let reply: ClaireaReply = rule;
  if (await isAiEnabled().catch(() => false)) {
    const ai = await answerWithClaude({
      message: parsed.data.message,
      history: parsed.data.history,
      events,
    });
    if (ai) {
      reply = ai.escalate
        ? { text: ai.text, followups: rule.followups, confidence: "low", source: "ai", escalate: true }
        : {
            ...rule,
            text: ai.text,
            source: "ai",
            confidence: rule.source === "fallback" ? "medium" : rule.confidence,
            escalate: false,
            // The rule fallback has no links worth keeping.
            ...(rule.source === "fallback" ? { cta: undefined, recommendations: undefined } : {}),
          };
    }
  }
  return NextResponse.json({ ok: true, reply });
}
