/**
 * The "new" badge window.
 *
 *   npx tsx scripts/check-courses.ts
 *
 * Worth pinning because the rule is a subtraction against wall-clock
 * time, and the two ends of it — the exact boundary and a timestamp from
 * the future — are the cases nobody hits by hand.
 */

import { isNewlyPublished, newBadgeRemaining, NEW_FOR_DAYS } from "../lib/courses";

const now = new Date("2026-09-10T12:00:00Z");
const hoursAgo = (h: number) =>
  new Date(now.getTime() - h * 3600_000).toISOString();

const cases: Array<[string, string | null, boolean]> = [
  ["just published", hoursAgo(0), true],
  ["1 hour old", hoursAgo(1), true],
  ["2 days old", hoursAgo(48), true],
  ["2 days 23h old", hoursAgo(71), true],
  // Exactly at the boundary the badge is gone, not still showing.
  ["exactly 3 days", hoursAgo(NEW_FOR_DAYS * 24), false],
  ["4 days old", hoursAgo(96), false],
  ["never published", null, false],
  // A clock ahead of ours is a machine problem, not a new course.
  ["published in the future", new Date(now.getTime() + 3600_000).toISOString(), false],
];

let failures = 0;
for (const [name, ts, want] of cases) {
  const got = isNewlyPublished(ts, now);
  const ok = got === want;
  if (!ok) failures++;
  const rem = ts ? newBadgeRemaining(ts, now) : null;
  console.log(
    `${ok ? "PASS" : "FAIL"}  ${name.padEnd(24)}${String(got).padEnd(7)}${rem ?? ""}`,
  );
  if (!ok) console.log(`      expected ${want}`);
}

console.log(
  failures === 0 ? "\nAll badge cases passed." : `\n${failures} failed.`,
);
process.exit(failures === 0 ? 0 : 1);
