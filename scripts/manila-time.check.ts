/**
 * Booking times are Manila's, whatever timezone the machine is in.
 *
 * Run under several, and every answer must be the same:
 *
 *   npx tsx scripts/manila-time.check.ts UTC                  (Vercel)
 *   npx tsx scripts/manila-time.check.ts Asia/Manila          (a laptop in Manila)
 *   npx tsx scripts/manila-time.check.ts America/Los_Angeles  (a device set elsewhere)
 *
 * The zone is an argument rather than TZ=… because Git Bash drops a TZ
 * value with a slash in it before Node sees it; Node honours a change
 * made at run time, and nothing below touches a date before it.
 *
 * The bug this guards: the server built a booking's instant with
 * setHours() on its own clock. On Vercel that clock is UTC, so a request
 * for 8:30 AM was saved as 8:30 UTC — 4:30 PM in Manila, where the admin
 * saw it — and a 10:30 AM one showed as 6:30 PM, after closing.
 */
import {
  addDays,
  cellYmd,
  formatManila,
  manilaHHMM,
  manilaInstant,
  manilaMonthStart,
  manilaYmd,
} from "../lib/time/manila";
import {
  hasLapsed,
  openTimesOf,
  preferredTimesOf,
  requestsOn,
} from "../lib/schedule/preferred";
import { bookingStatus } from "../lib/appointments";

if (process.argv[2]) process.env.TZ = process.argv[2];

const failures: string[] = [];
function eq(label: string, got: unknown, want: unknown) {
  const g = JSON.stringify(got);
  const w = JSON.stringify(want);
  if (g !== w) failures.push(`${label}: got ${g}, want ${w}`);
}

const at = (iso: string) => Date.parse(iso);

// ── The clock itself ──────────────────────────────────────────────────
eq("8:30 AM on Oct 12 in Manila", manilaInstant("2026-10-12", "08:30")?.toISOString(), "2026-10-12T00:30:00.000Z");
eq("Manila date of 00:30 UTC", manilaYmd("2026-10-12T00:30:00Z"), "2026-10-12");
eq("Manila time of 00:30 UTC", manilaHHMM("2026-10-12T00:30:00+00:00"), "08:30");
eq("Manila midnight is the new day", manilaYmd("2026-10-11T16:00:00.000Z"), "2026-10-12");
eq("a second before Manila midnight", manilaYmd("2026-10-11T15:59:59Z"), "2026-10-11");
eq("into the new year", addDays("2026-12-31", 1), "2027-01-01");
eq("back over February", addDays("2026-03-01", -1), "2026-02-28");
eq("February 30th doesn't exist", manilaInstant("2026-02-30"), null);
eq("24:00 isn't a time", manilaInstant("2026-10-12", "24:00"), null);
eq("not a date", manilaInstant("12/10/2026"), null);
eq("written on Manila's clock", formatManila("2026-10-12T00:30:00Z", { hour: "numeric", minute: "2-digit" }), "8:30 AM");
eq("a calendar cell is the day it shows", cellYmd(new Date(2026, 9, 12)), "2026-10-12");
const oct = manilaMonthStart(at("2026-09-30T16:30:00Z")); // Oct 1, 00:30 in Manila
eq("the month Manila is in", [oct.getFullYear(), oct.getMonth() + 1, oct.getDate()], [2026, 10, 1]);

// ── The day a booking page sends, from any device ────────────────────
// Older pages sent the device's midnight as a timestamp; the server now
// reads the Manila day it falls on. Newer pages send "YYYY-MM-DD".
eq("midnight Oct 12 on a device in Manila", manilaYmd("2026-10-11T16:00:00.000Z"), "2026-10-12");
eq("midnight Oct 12 on a device in UTC", manilaYmd("2026-10-12T00:00:00.000Z"), "2026-10-12");
eq("midnight Oct 12 on a device in California", manilaYmd("2026-10-12T07:00:00.000Z"), "2026-10-12");

// ── A request and its times ──────────────────────────────────────────
// Clareia Say's request, as the fixed data holds it: 8:30 AM first.
const clareia = {
  status: "pending",
  scheduled_at: "2026-10-12T00:30:00+00:00",
  preferred_times: ["08:30", "11:00", "13:30"],
  notes: null,
};
eq("her three times, first choice first", preferredTimesOf(clareia), ["08:30", "11:00", "13:30"]);
eq("at 11:01 AM only 1:30 PM is left", openTimesOf(clareia, at("2026-10-12T03:01:00Z")), ["13:30"]);
eq("at 1:29 PM it can still be answered", hasLapsed(clareia, at("2026-10-12T05:29:00Z")), false);
eq("at 1:31 PM it has lapsed", hasLapsed(clareia, at("2026-10-12T05:31:00Z")), true);
eq("a day later it reads expired", bookingStatus(clareia, at("2026-10-13T01:00:00Z")), "expired");
eq("the day before it reads pending", bookingStatus(clareia, at("2026-10-11T01:00:00Z")), "pending");
eq("an approved one never expires", hasLapsed({ ...clareia, status: "confirmed" }, at("2026-10-13T01:00:00Z")), false);

// As the unfixed data held it: 8:30 "UTC", which Manila reads as 4:30 PM
// — a time she never offered, so the admin saw four choices.
eq("the unfixed row shows a time she didn't pick", preferredTimesOf({ ...clareia, scheduled_at: "2026-10-12T08:30:00+00:00" })[0], "16:30");

// ── What block time has to leave alone ───────────────────────────────
const day = "2026-10-12";
const bookings = [
  clareia,
  { status: "confirmed", scheduled_at: "2026-10-12T02:00:00Z", preferred_times: ["10:00", "15:00"], notes: null },
  { status: "rejected", scheduled_at: "2026-10-12T06:00:00Z", preferred_times: ["14:00"], notes: null },
  { status: "pending", scheduled_at: "2026-10-13T00:00:00Z", preferred_times: ["08:00"], notes: null },
];
const before = at("2026-10-11T01:00:00Z");
eq(
  "requests on Oct 12 and the times they use",
  requestsOn(bookings, day, before).map((r) => r.times),
  [["08:30", "11:00", "13:30"], ["10:00"]],
);
eq("a lapsed request stops holding its times", requestsOn(bookings, day, at("2026-10-13T01:00:00Z")).length, 1);

const zone = process.env.TZ ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
const local = new Date(2026, 9, 12).toISOString();
if (failures.length > 0) {
  console.error(`FAILED under ${zone} (local midnight Oct 12 = ${local}):\n  ${failures.join("\n  ")}`);
  process.exit(1);
}
console.log(`All Manila time checks pass under ${zone} (local midnight Oct 12 = ${local}).`);
