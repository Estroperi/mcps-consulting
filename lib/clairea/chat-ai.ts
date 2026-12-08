/**
 * Clairéa's AI layer: Claude Haiku 5.5 writes the answer, grounded in the
 * same facts the rule engine uses (knowledge.ts), a map of the website and
 * the webinars open now.
 *
 * Runs only when both gates are open (the Consultant's AI switch and
 * ANTHROPIC_API_KEY); the route checks them. Any failure returns null and
 * the route answers from the rules, so the chat never goes quiet.
 *
 * Privacy (RA 10173): the visitor's messages go through redactPersonal,
 * so emails, phone numbers and ID/account numbers never reach the AI
 * service. Nothing is stored.
 */

import type Anthropic from "@anthropic-ai/sdk";
import { knowledge } from "@/lib/clairea/knowledge";
import { redactPersonal } from "@/lib/clairea/redact";
import { formatEventDate, type Event } from "@/data/events";

export type ChatTurn = { role: "user" | "clairea"; text: string };
export type AiChatAnswer = { text: string; escalate: boolean };

/**
 * The cheapest model (Claude Haiku 5.5, $0.10 / $0.50 per million tokens),
 * thinking off and low effort: a chat reply costs a few hundredths of a
 * peso. The facts sit in a fixed system prompt, so repeat questions read
 * it from the prompt cache at a tenth of the price.
 */
export const CHAT_MODEL = "claude-haiku-5-5";

const SITE_MAP = `Pages: Home (/), About Coach Tina and MCPS (/about), Services Offered (/services; click a service to send an inquiry about it), Portfolio of clients (/portfolio), Events: free webinars (/events), Newsletter (/newsletter), Contact form (/contact), Privacy (/privacy), Log In (/login), Register (/register), Forgot password (/forgot-password; sends a reset link by email).
Logged-in customers also have: Appointment (/schedule; book a 30-minute online meeting by picking a date and exactly three times, with topics; the team approves one time or rejects with a reason, and a rejected request can be booked again), My profile (/dashboard) with Bookings, Learning Hub, Events, Project and Billing, and Manage Profile (change password, subscribe or unsubscribe, delete account).
Registering asks for first and last name, email, country, company (optional) and a password. The Terms and conditions are accepted at every log-in.
Learning Hub courses open only for people on a company project's roster; some open at once, others with a course code given at that day's session. Finishing a course gives an e-certificate (PDF).`;

/* Fixed text first, so the prompt cache can reuse it between visitors. */
const FACTS = knowledge
  .filter((k) => k.id !== "fallback")
  .map((k) => `## ${k.topic}\n${k.answer}${k.cta ? `\n(Page: ${k.cta.href})` : ""}`)
  .join("\n\n");

const SYSTEM = `You are Clairéa, the virtual assistant on MCPS Consulting's website (MCPS Human Resource Consulting Services, founded and led by Coach Tina Sioson).

Answer visitors' questions using ONLY the website map and facts below and the list of open webinars in the visitor's message. Rules:
- If they don't cover the question, don't guess: say briefly that you don't have that information and set "escalate" to true, so the visitor is offered to send it to the team as an inquiry.
- Never invent prices, dates, people, clients, credentials, policies or features. Coaching and consulting are quoted per engagement after a discovery call.
- The website does not email booking answers or event confirmations. Booking answers and meeting links appear in My profile → Bookings.
- Keep it short: at most 3 sentences or about 70 words, plain words, warm and professional. No markdown, no lists, no emojis. Mention a page by its name and path, e.g. Events (/events).
- Reply in the visitor's language: English, Filipino or Taglish.
- Small talk (greetings, thanks, goodbye) is fine: answer briefly and offer help.
- Stay on MCPS topics. Politely decline anything unrelated (homework, coding, other companies), with "escalate" false.
- You can't book, register, pay or change accounts for the visitor; tell them where on the site to do it.

# The website
${SITE_MAP}

# Facts
${FACTS}`;

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["text", "escalate"],
  properties: {
    text: { type: "string" },
    escalate: { type: "boolean" },
  },
} as const;

function eventLines(events: Event[] | undefined): string {
  if (!events || events.length === 0) return "Open webinars: none right now.";
  return (
    "Open webinars (free, online; log in to reserve a seat):\n" +
    events
      .slice(0, 6)
      .map((e) => `- ${e.title}: ${formatEventDate(e.starts_at)} (/events/${e.slug})`)
      .join("\n")
  );
}

export async function answerWithClaude(input: {
  message: string;
  history?: ChatTurn[];
  events?: Event[];
}): Promise<AiChatAnswer | null> {
  try {
    const { default: AnthropicClient } = await import("@anthropic-ai/sdk");
    // A chat reply that takes longer than this is worse than the rule answer.
    const client = new AnthropicClient({ timeout: 15_000, maxRetries: 1 });

    // The last few turns are enough for follow-up questions.
    const past: Anthropic.MessageParam[] = (input.history ?? [])
      .slice(-6)
      .map((t) => ({
        role: t.role === "user" ? ("user" as const) : ("assistant" as const),
        content: redactPersonal(t.text).slice(0, 600) || "…",
      }));
    // The API wants the first turn from the user.
    while (past.length && past[0].role !== "user") past.shift();

    const response = await client.messages.create({
      model: CHAT_MODEL,
      max_tokens: 600,
      thinking: { type: "disabled" },
      output_config: {
        effort: "low",
        format: { type: "json_schema", schema: SCHEMA },
      },
      system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
      messages: [
        ...past,
        {
          role: "user",
          content: `${eventLines(input.events)}\n\nVisitor: ${redactPersonal(input.message)}`,
        },
      ],
    });

    if (response.stop_reason === "refusal" || response.stop_reason === "max_tokens") return null;
    const raw = response.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("");
    const parsed = JSON.parse(raw) as Partial<AiChatAnswer>;
    const text = typeof parsed.text === "string" ? parsed.text.trim() : "";
    if (!text) return null;
    return { text, escalate: parsed.escalate === true };
  } catch (err) {
    console.error("[clairea] AI answer failed, using the rules:", err instanceof Error ? err.message : err);
    return null;
  }
}
