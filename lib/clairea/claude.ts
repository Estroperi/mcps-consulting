/**
 * One call to Claude for a piece of writing — the meeting write-up, the
 * no-show report, the project description and the contract check all go
 * through here.
 *
 * Claude Haiku 5.5, the cheapest model ($0.10 / $0.50 per million tokens),
 * with thinking off and the caller's effort (8 December 2026: "make them
 * cheap, I don't want to drain my tokens"). A write-up costs well under a
 * peso. A policy decline comes back as stop_reason "refusal" and is
 * reported rather than shown as empty text.
 *
 * Callers keep the two gates every AI feature has here — the admin's
 * switch and an API key — and check them before calling.
 */

import type Anthropic from "@anthropic-ai/sdk";
import { redactPersonal } from "@/lib/clairea/redact";

export const WRITING_MODEL = "claude-haiku-5-5";

export type WritingResult = { ok: true; text: string } | { ok: false; message: string };

export async function writeWithClaude(input: {
  system: string;
  prompt: string;
  effort?: "low" | "medium" | "high";
}): Promise<WritingResult> {
  try {
    const { default: AnthropicClient } = await import("@anthropic-ai/sdk");
    const client = new AnthropicClient();

    const response = await client.messages.create({
      model: WRITING_MODEL,
      max_tokens: 4000,
      thinking: { type: "disabled" },
      output_config: { effort: input.effort ?? "low" },
      system: input.system,
      // Emails, phone numbers and ID/account numbers never leave our server.
      messages: [{ role: "user", content: redactPersonal(input.prompt) }],
    });

    if (response.stop_reason === "refusal") {
      return { ok: false, message: "The model declined to write this one. Write it by hand." };
    }

    const text = response.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("\n")
      .trim();
    if (!text) return { ok: false, message: "The model came back empty. Try again." };
    return { ok: true, text };
  } catch (err) {
    // Surfaced, not swallowed: a silent failure looks like a button that
    // does nothing.
    const { default: AnthropicClient } = await import("@anthropic-ai/sdk");
    if (err instanceof AnthropicClient.RateLimitError) {
      return { ok: false, message: "Rate limited — try again in a moment." };
    }
    if (err instanceof AnthropicClient.AuthenticationError) {
      return { ok: false, message: "The API key was refused. Check ANTHROPIC_API_KEY." };
    }
    return { ok: false, message: "Couldn't reach the AI service. Your text is saved." };
  }
}
