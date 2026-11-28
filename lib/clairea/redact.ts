/**
 * Data minimisation before anything leaves for the AI service (Data
 * Privacy Act of 2012, RA 10173: collect and share no more than the
 * purpose needs).
 *
 * The write-ups need the engagement, the people's names and what was
 * said; they never need anyone's email address, phone number, ID or
 * account number. Those are taken out here, on our server, so the AI
 * provider never receives them. Amounts (₱150,000.00) and dates are left
 * alone: they have separators or are too short to match.
 */

const RULES: Array<[RegExp, string]> = [
  // name@domain.tld
  [/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email removed]"],
  // PH mobile: +63 917 123 4567, 0917-123-4567, 09171234567
  [/(?:\+?63[\s-]?|\b0)9\d{2}[\s-]?\d{3}[\s-]?\d{4}\b/g, "[phone removed]"],
  // Landlines: (02) 8123 4567, 02-8123-4567, +63 2 8123 4567
  [/(?:\+?63[\s-]?|\(0?2\)\s?|\b0)2[\s-]?\d{4}[\s-]?\d{4}\b/g, "[phone removed]"],
  [/\(0?2\)\s?\d{4}[\s-]?\d{4}\b/g, "[phone removed]"],
  // TIN, SSS, PhilHealth and similar dashed IDs: 123-456-789-000
  [/\b\d{2,4}-\d{3,7}-\d{1,4}(?:-\d{1,5})?\b/g, "[ID number removed]"],
  // Bank and e-wallet account numbers, card numbers: 10 to 19 digits,
  // optionally grouped in fours
  [/\b(?:\d[ -]?){9,18}\d\b/g, "[account number removed]"],
];

export function redactPersonal(text: string): string {
  let out = text;
  for (const [re, label] of RULES) out = out.replace(re, label);
  return out;
}
