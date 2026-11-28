/**
 * One call to Claude for a piece of writing — the meeting write-up and the
 * no-show report both go through here.
 *
 * Claude Opus 5.5 with adaptive thinking; effort is set explicitly (its
 * default is medium). A policy decline comes back as stop_reason
 * "refusal": the server-side fallback is on, so the same request is
 * re-run on the model the API picks for that category, and a refusal
 * that survives it is reported rather than shown as empty text.
 *
 * Callers keep the two gates every AI feature has here — the admin's
 * switch and an API key — and check them before calling.
 */

import type Anthropic from "@anthropic-ai/sdk";
import { redactPersonal } from "@/lib/clairea/redact";

export const WRITING_MODEL = "claude-opus-5-5";

export type WritingResult = { ok: true; text: string } | { ok: false; message: string };

export async function writeWithClaude(input: {
  system: string;
  prompt: string;
  effort?: "low" | "medium" | "high";
}): Promise<WritingResult> {
  try {
    const { default: AnthropicClient } = await import("@anthropic-ai/sdk");
    const client = new AnthropicClient();

    const response = await client.beta.messages.create({
      model: WRITING_MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      thinking: { type: "adaptive" },
      output_config: { effort: input.effort ?? "medium" },
      system: input.system,
      // Emails, phone numbers and ID/account numbers never leave our server.
      messages: [{ role: "user", content: redactPersonal(input.prompt) }],
    });

    if (response.stop_reason === "refusal") {
      return { ok: false, message: "The model declined to write this one. Write it by hand." };
    }

    const text = response.content
      .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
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
