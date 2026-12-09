import { NextResponse } from "next/server";
import { z } from "zod";
import { composeReply, type ClaireaReply } from "@/lib/clairea/engine";
import { answerWithClaude } from "@/lib/clairea/chat-ai";
import { openEvents } from "@/lib/events-live";
import { isAiEnabled } from "@/lib/db/store";
import { getCurrentUser } from "@/lib/auth";
import { xenditEnabled } from "@/lib/payments/xendit";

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
 * A cap on AI answers per visitor, so a script hammering the chat can't
 * spend the API credit (8 December 2026). Past it the visitor still gets
 * answers, from the rules, which cost nothing. Counted per server
 * instance, which is enough to stop one source looping.
 */
const AI_PER_WINDOW = 20;
const WINDOW_MS = 10 * 60 * 1000;
const aiUse = new Map<string, number[]>();

function aiAllowed(req: Request): boolean {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0]!.trim() || "unknown";
  const now = Date.now();
  const recent = (aiUse.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= AI_PER_WINDOW) {
    aiUse.set(ip, recent);
    return false;
  }
  recent.push(now);
  aiUse.set(ip, recent);
  if (aiUse.size > 5000) aiUse.clear(); // keep memory bounded
  return true;
}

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
  // Who is asking: a guest is told how to get an account, a customer is
  // sent straight to the page, by name.
  const me = await getCurrentUser().catch(() => null);
  const last = [...(parsed.data.history ?? [])].reverse().find((m) => m.role === "clairea");
  const rule = composeReply(parsed.data.message, {
    events,
    user: me ? { role: me.role, name: me.name } : null,
    onlinePay: xenditEnabled(),
    prevEscalated: !!last && /pass (it|your question|this) (on|to the team)|submit an inquiry|hand it to the team/i.test(last.text),
  });

  let reply: ClaireaReply = rule;
  if (aiAllowed(req) && (await isAiEnabled().catch(() => false))) {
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
