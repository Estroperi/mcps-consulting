/**
 * Events catalog — webinars, workshops, training sessions.
 *
 * Mirrors the Newsletter & Event Registration Dashboard module from the
 * updated project documentation. Each event is publicly browseable and
 * accepts one-click registration. Capacity is optional (null = unlimited).
 */

export type EventKind = "webinar" | "workshop" | "training" | "panel";
export type EventStatus = "upcoming" | "live" | "completed" | "cancelled";

export type Event = {
  slug: string;
  title: string;
  tagline: string;
  description: string[];
  kind: EventKind;
  status: EventStatus;
  /** ISO datetime in PHT */
  starts_at: string;
  duration_minutes: number;
  /** "online" or a venue name */
  location: string;
  is_online: boolean;
  /** null = unlimited, otherwise a hard cap */
  capacity: number | null;
  /** preset count of pre-existing registrations (demo only) */
  registered: number;
  /** PHP price; 0 = free */
  price: number;
  host: string;
  cover_gradient: string;
  tags: string[];
};

export const events: Event[] = [
  {
    slug: "people-first-leadership-webinar-may",
    title: "People-First Leadership: a free 60-minute webinar",
    tagline:
      "How to lead humans, not headcount — without sliding into burnout culture.",
    description: [
      "An open-door session with Coach Tina on the leadership stance she teaches across her premium masterclass — distilled into one practical hour.",
      "We'll walk through the two stances every leader switches between, the four-part coaching conversation script, and how to spot disengagement before it shows up in your engagement survey.",
      "Bring questions. The last 15 minutes are live Q&A.",
    ],
    kind: "webinar",
    status: "upcoming",
    starts_at: "2026-05-23T19:00:00+08:00",
    duration_minutes: 60,
    location: "Online · Zoom",
    is_online: true,
    capacity: 500,
    registered: 312,
    price: 0,
    host: "Coach Tina Sioson",
    cover_gradient: "from-maroon-900 via-maroon-800 to-gold-500",
    tags: ["leadership", "free", "webinar"],
  },
  {
    slug: "feedback-fluency-workshop",
    title: "Feedback Fluency Lab — half-day workshop",
    tagline:
      "Stop sandwiching. Start having real conversations that change behavior.",
    description: [
      "A live, interactive 4-hour workshop for managers who keep avoiding the feedback talks they know they need to have.",
      "You'll leave with: the SBIA script for giving direct feedback, the four moves for receiving feedback well, and a practice partner you've actually tried both with — twice.",
      "Limited to 30 seats so everyone gets at least one round of personalized coaching.",
    ],
    kind: "workshop",
    status: "upcoming",
    starts_at: "2026-06-07T09:00:00+08:00",
    duration_minutes: 240,
    location: "MCPS Studio · Antipolo",
    is_online: false,
    capacity: 30,
    registered: 19,
    price: 2500,
    host: "Coach Tina Sioson + 2 associate coaches",
    cover_gradient: "from-maroon-800 via-maroon-700 to-maroon-600",
    tags: ["feedback", "managers", "workshop"],
  },
  {
    slug: "first-time-manager-bootcamp",
    title: "First-Time Manager Bootcamp · 3-week cohort",
    tagline:
      "Three Saturdays. One small group. The transition you wish you'd had a manual for.",
    description: [
      "A guided 3-week cohort for individual contributors who just stepped into a manager role (or are about to). Three live 90-minute Saturday sessions, plus a private group chat for between-session questions.",
      "Topics: running your first 1:1, delegation that develops, coaching vs. directing, and how to be the manager you wish you'd had.",
    ],
    kind: "training",
    status: "upcoming",
    starts_at: "2026-06-14T10:00:00+08:00",
    duration_minutes: 90,
    location: "Online · Zoom",
    is_online: true,
    capacity: 25,
    registered: 9,
    price: 4500,
    host: "Coach Tina Sioson",
    cover_gradient: "from-cocoa-900 via-maroon-900 to-maroon-700",
    tags: ["first-time manager", "cohort", "bootcamp"],
  },
  {
    slug: "rest-as-strategy-panel",
    title: "Rest as Strategy: a panel on recovery & high performance",
    tagline:
      "Three senior leaders, one coach, on building cultures where rest isn't a reward.",
    description: [
      "A free 75-minute panel discussion with three Philippine senior leaders sharing how they've built rest into their team's operating rhythm — without sacrificing output.",
      "Open to the public. Recording shared with all registrants whether you can attend live or not.",
    ],
    kind: "panel",
    status: "upcoming",
    starts_at: "2026-07-12T18:30:00+08:00",
    duration_minutes: 75,
    location: "Online · YouTube Live",
    is_online: true,
    capacity: null,
    registered: 1240,
    price: 0,
    host: "Coach Tina Sioson + 3 panelists",
    cover_gradient: "from-gold-500 via-maroon-700 to-maroon-900",
    tags: ["panel", "wellbeing", "free"],
  },
  {
    slug: "culture-thats-real-deepdive",
    title: "Culture That's Real — full-day deep dive",
    tagline:
      "Stop printing values. Diagnose what your team actually believes.",
    description: [
      "An intensive full-day session for HR leads and senior leaders. Includes the 3-question diagnostic Coach Tina uses on every OD engagement, applied to your own organization in real time.",
      "Lunch, coffee, and printed workbook included. Limited to 18 seats.",
    ],
    kind: "workshop",
    status: "upcoming",
    starts_at: "2026-08-09T09:00:00+08:00",
    duration_minutes: 480,
    location: "MCPS Studio · Antipolo",
    is_online: false,
    capacity: 18,
    registered: 6,
    price: 8500,
    host: "Coach Tina Sioson",
    cover_gradient: "from-maroon-900 via-cocoa-900 to-cocoa-800",
    tags: ["culture", "OD", "deep-dive"],
  },
];

export function getEvent(slug: string): Event | undefined {
  return events.find((e) => e.slug === slug);
}

/** Sorted upcoming-first, soonest at top. */
export function upcomingEvents(): Event[] {
  return [...events]
    .filter((e) => e.status === "upcoming")
    .sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime());
}

/** Format an event's start datetime as "Sat, May 23 · 7:00 PM PHT". */
export function formatEventDate(iso: string): string {
  const d = new Date(iso);
  const date = d.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  const time = d.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  return `${date} · ${time} PHT`;
}
