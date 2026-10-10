/**
 * What a customer can say the meeting is about.
 *
 * The client asked (9 October 2026) for the booking form to offer the
 * usual reasons people book Coach Tina, plus "Others" with a box for
 * anything that isn't listed. The topic travels in the booking's notes as
 * a first line — "Topic: Leadership development" — so it needs no new
 * column, and a booking made before the list existed simply has none.
 */

export const OTHER_TOPIC = "Others";

export const BOOKING_TOPICS = [
  "Leadership development",
  "Team building and engagement",
  "Organizational development and culture",
  "HR systems and policies",
  "Performance management",
  "Training or workshop for my team",
  "Executive or one-on-one coaching",
  "Speaking engagement",
  OTHER_TOPIC,
] as const;

/** Every booking is the same first conversation: half an hour, online. */
export const MEETING_MINUTES = 30;

const TOPIC_LINE = /^Topic:\s*(.+?)\s*(?:\n+|$)/i;

/** The notes a booking is saved with: the topic line, then the customer's words. */
export function notesWithTopic(topic: string | undefined, notes: string | undefined): string | undefined {
  const t = topic?.trim();
  const n = notes?.trim();
  if (!t) return n || undefined;
  return n ? `Topic: ${t}\n\n${n}` : `Topic: ${t}`;
}

/** The topic line read back off the notes, and what's left of them. */
export function splitTopic(notes?: string | null): { topic: string | null; rest: string } {
  const text = (notes ?? "").trim();
  const m = TOPIC_LINE.exec(text);
  if (!m) return { topic: null, rest: text };
  return { topic: m[1], rest: text.slice(m[0].length).trim() };
}

/**
 * The topics in a stored topic line. Since 11 October 2026 a customer can
 * pick more than one; they're kept on the same line, joined with "; ".
 */
export function topicList(topic: string | null | undefined): string[] {
  return (topic ?? "")
    .split(";")
    .map((t) => t.trim())
    .filter(Boolean);
}
