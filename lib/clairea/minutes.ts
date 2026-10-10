/**
 * The two write-ups a session gets (client, 10 October 2026):
 *
 *   Held                 the minutes of the meeting. The consultant's notes
 *                        go to Claude, which returns the formal minutes —
 *                        header, introduction, summary, action items and
 *                        recommendations drawn from what the notes say.
 *   Didn't push through  a no-show report. The admin ticks the reasons from
 *                        a list and may add notes; Claude writes the formal
 *                        report from them, which the admin then edits.
 *
 * Both open with the session's own facts — the engagement, the client,
 * which meeting, the date and time — so neither the admin nor the model
 * has to retype them.
 *
 * The minutes have no rule-based twin: structuring someone's prose is what
 * a model does, and a keyword pass dressed up as a summarizer would put
 * words into a record the client is sent. The no-show report is different
 * — its inputs are a list of reasons and a few dates — so when the AI
 * layer is off it is written from a fixed formal template instead, and
 * says nothing the admin didn't pick.
 */

import { writeWithClaude, type WritingResult } from "@/lib/clairea/claude";

export type SummaryResult = WritingResult;

/** The facts every write-up opens with. */
export type SessionFacts = {
  engagement: string;
  customer: string;
  organization: string;
  /** "3rd meeting", or the session's own title. */
  meetingTitle: string;
  /** "October 9, 2026, 10:00 AM", Manila; null when the session had no date. */
  when: string | null;
};

function factLines(f: SessionFacts): string {
  return [
    `Engagement: ${f.engagement}`,
    `Client: ${f.customer}, ${f.organization}`,
    `Session: ${f.meetingTitle}`,
    `Date and time: ${f.when ?? "not set"} (Philippine time)`,
  ].join("\n");
}

/* ─── Minutes of the meeting ─────────────────────────────────────────── */

const MINUTES_SYSTEM = `You write up client sessions for MCPS Consulting, an HR and
organisational development consultancy led by Coach Tina Sioson. You are
given the session's facts and one consultant's raw notes from it.

Return plain text in exactly this shape, and nothing else:

MINUTES OF THE MEETING
Engagement: <from the facts>
Client: <from the facts>
Session: <from the facts>
Date and time: <from the facts>

INTRODUCTION
One short paragraph that opens the record: which session of which
engagement this was, with whom, and when.

SUMMARY
Two to four short paragraphs in plain professional English: what was
discussed and what was decided.

ACTION ITEMS
A checklist, one line each, starting with "- [ ] ". Name the owner when
the notes identify one, and the date when they give one.

RECOMMENDATIONS
Two to five numbered recommendations for the engagement's next steps,
grounded in what the notes describe.

Rules that matter more than polish:
- Facts, decisions, dates, owners, numbers and commitments come only from
  the notes and the session facts. Do not invent any. This becomes a record
  the client is sent.
- Recommendations are suggestions, worded as suggestions ("Consider…",
  "It may help to…"), never presented as something that was agreed.
- Where the notes are ambiguous, write the ambiguity rather than resolving
  it — "timeline to be confirmed" is correct, an invented date is not.
- If the notes are too thin to write up, say so in one line under SUMMARY
  and leave ACTION ITEMS and RECOMMENDATIONS empty.`;

export async function summariseMinutes(input: SessionFacts & { minutes: string }): Promise<SummaryResult> {
  const text = input.minutes.trim();
  if (text.length < 40) {
    return { ok: false, message: "There aren't enough notes here to write up yet." };
  }
  return writeWithClaude({
    system: MINUTES_SYSTEM,
    prompt: `${factLines(input)}\n\nRaw notes:\n${text}`,
    effort: "medium",
  });
}

/* ─── No-show report ─────────────────────────────────────────────────── */

export type NoShowFacts = SessionFacts & {
  /** The reasons the admin ticked, in the list's words. */
  reasons: string[];
  /** Anything the admin added. */
  notes: string;
  /** "October 16, 2026, 10:00 AM" — or null when not set yet. */
  rescheduledTo: string | null;
  contracted: number;
  held: number;
};

const NO_SHOW_SYSTEM = `You write formal no-show reports for MCPS Consulting, an HR and
organisational development consultancy led by Coach Tina Sioson. A
scheduled client session did not push through. You are given the
session's facts, the reasons the consultant selected, where the session
was rescheduled to, and any notes.

Return plain text in exactly this shape, and nothing else:

NO-SHOW REPORT
Engagement: <from the facts>
Client: <from the facts>
Session: <from the facts>
Scheduled date and time: <from the facts>
Rescheduled to: <from the facts>

INTRODUCTION
One short formal paragraph stating that the session did not push through
as scheduled.

REASONS
One short formal paragraph per selected reason, in the order given,
explaining it in neutral, courteous language.

IMPACT ON THE ENGAGEMENT
One short paragraph: the session is still owed under the contract and
moves to the rescheduled date (or will be scheduled), using the session
counts given.

NEXT STEPS
Two to four numbered steps that follow from the reasons and the new date.

Rules:
- Use only the facts, reasons and notes given. Do not invent names,
  events, causes or blame beyond them.
- Keep the tone neutral and professional; this record may be shared with
  the client.`;

export async function writeNoShowReport(input: NoShowFacts): Promise<SummaryResult> {
  if (input.reasons.length === 0) {
    return { ok: false, message: "Pick at least one reason first." };
  }
  return writeWithClaude({
    system: NO_SHOW_SYSTEM,
    prompt: [
      factLines(input),
      `Rescheduled to: ${input.rescheduledTo ?? "to be scheduled"}`,
      `Sessions held so far: ${input.held} of ${input.contracted} contracted`,
      "",
      "Reasons selected:",
      ...input.reasons.map((r) => `- ${r}`),
      "",
      `Notes: ${input.notes.trim() || "(none)"}`,
    ].join("\n"),
    effort: "low",
  });
}

/**
 * The same report without the AI layer: a fixed formal layout filled with
 * exactly what was picked — nothing added.
 */
export function noShowReportTemplate(input: NoShowFacts): string {
  const reasons = input.reasons.length ? input.reasons : ["Reason to be confirmed"];
  return [
    "NO-SHOW REPORT",
    `Engagement: ${input.engagement}`,
    `Client: ${input.customer}, ${input.organization}`,
    `Session: ${input.meetingTitle}`,
    `Scheduled date and time: ${input.when ?? "not set"}`,
    `Rescheduled to: ${input.rescheduledTo ?? "to be scheduled"}`,
    "",
    "INTRODUCTION",
    `The ${input.meetingTitle} of ${input.engagement}, scheduled for ${input.when ?? "a date to be confirmed"}, did not push through as planned. This report records why and what happens next.`,
    "",
    "REASONS",
    ...reasons.map((r, i) => `${i + 1}. ${r}.`.replace(/\.\.$/, ".")),
    ...(input.notes.trim() ? ["", `Notes: ${input.notes.trim()}`] : []),
    "",
    "IMPACT ON THE ENGAGEMENT",
    `The session is still owed under the contract: ${input.held} of ${input.contracted} contracted sessions have been held. ${
      input.rescheduledTo
        ? `It moves to ${input.rescheduledTo}.`
        : "It will be given a new date with the client."
    }`,
    "",
    "NEXT STEPS",
    input.rescheduledTo
      ? `1. Confirm the new schedule (${input.rescheduledTo}) with ${input.customer}.`
      : `1. Agree a new date with ${input.customer} and set it in the Session Tracker.`,
    "2. Send the meeting details to the participants.",
    "3. Note any follow-up needed before the rescheduled session.",
    "",
  ].join("\n");
}
