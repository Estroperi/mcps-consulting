/**
 * The AI meeting summarizer.
 *
 * Takes an admin's raw notes and returns an executive summary plus a
 * checklist of action items. Unlike the document classifier, this one has
 * no rule-based twin: structuring prose is something a model does and a
 * regex does not, and a keyword pass dressed up as a summarizer would be
 * worse than an honest "this needs the AI layer" — it would put words
 * into a record the client is sent.
 *
 * So the whole feature sits behind the same two gates as everything else
 * (admin switch + API key), and when they're closed the caller is told
 * plainly rather than handed something inferior.
 */

import type Anthropic from "@anthropic-ai/sdk";

export type SummaryResult =
  | { ok: true; text: string }
  | { ok: false; message: string };

const SYSTEM = `You clean up meeting notes for an HR and organisational
development consultancy. You are given one consultant's raw notes from a
client session.

Return two sections and nothing else:

EXECUTIVE SUMMARY
Two to four short paragraphs in plain professional English. Say what was
discussed and what was decided.

ACTION ITEMS
A checklist. One line each, starting with "- [ ] ". Name the owner when the
notes identify one, and the date when they give one.

Rules that matter more than polish:
- Use only what is in the notes. Do not invent decisions, dates, owners,
  numbers, or commitments. This becomes a record the client is sent.
- Where the notes are ambiguous, write the ambiguity rather than resolving
  it — "timeline to be confirmed" is correct, an invented date is not.
- Keep the consultant's meaning. You are tidying, not re-interpreting.
- If the notes are too thin to summarise, say so in one line under
  EXECUTIVE SUMMARY and leave ACTION ITEMS empty.`;

export async function summariseMinutes(input: {
  minutes: string;
  meetingTitle: string;
  engagement: string;
  customer: string;
}): Promise<SummaryResult> {
  const text = input.minutes.trim();
  if (text.length < 40) {
    return {
      ok: false,
      message: "There aren't enough notes here to summarise yet.",
    };
  }

  try {
    const { default: Anthropic } = await import("@anthropic-ai/sdk");
    const client = new Anthropic();

    const response = await client.messages.create({
      model: "claude-opus-5",
      max_tokens: 4096,
      system: SYSTEM,
      thinking: { type: "adaptive" },
      messages: [
        {
          role: "user",
          content:
            `Engagement: ${input.engagement}\n` +
            `Client: ${input.customer}\n` +
            `Session: ${input.meetingTitle}\n\n` +
            `Raw notes:\n${text}`,
        },
      ],
    });

    if (response.stop_reason === "refusal") {
      return {
        ok: false,
        message: "The model declined to summarise these notes.",
      };
    }

    const out = response.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("\n")
      .trim();

    if (!out) {
      return { ok: false, message: "The summarizer came back empty." };
    }
    return { ok: true, text: out };
  } catch (err) {
    // Surfaced rather than swallowed: unlike the document classifier,
    // there's no rule fallback here, so a silent failure would look like
    // the button simply doing nothing.
    const message =
      err instanceof Error && /rate|429/i.test(err.message)
        ? "Rate limited — try again in a moment."
        : "Couldn't reach the summarizer. Your notes are saved.";
    return { ok: false, message };
  }
}

/* ─── Export helpers ─────────────────────────────────────────────────── */

/**
 * Plain-text export of a write-up.
 *
 * Deliberately not a PDF built in the browser. A .txt/.md file opens in
 * Word, Docs and every editor, carries no rendering surprises, and is
 * something the admin can paste into the firm's own letterhead — which
 * is what "export to docs" is actually for.
 */
export function writeUpToDocument(input: {
  engagement: string;
  customer: string;
  meetingTitle: string;
  scheduledAt: string | null;
  body: string;
  kind: "minutes" | "summary";
}): string {
  const when = input.scheduledAt
    ? new Date(input.scheduledAt).toLocaleString("en-PH", {
        dateStyle: "long",
        timeStyle: "short",
      })
    : "Date not set";

  const heading =
    input.kind === "summary" ? "EXECUTIVE SUMMARY" : "MINUTES OF THE MEETING";

  return [
    "MCPS CONSULTING",
    heading,
    "",
    `Engagement : ${input.engagement}`,
    `Client     : ${input.customer}`,
    `Session    : ${input.meetingTitle}`,
    `Held       : ${when}`,
    "",
    "-".repeat(64),
    "",
    input.body.trim(),
    "",
  ].join("\n");
}
