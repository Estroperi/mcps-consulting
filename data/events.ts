/**
 * Events catalog — webinars, workshops, training sessions.
 *
 * Three free Zoom webinars for the demo (Coach Tina hosts everything).
 * Content adapted from Coach Tina's Facebook event posts at
 * https://www.facebook.com/tinasiosonn/.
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
  /** External URL (Facebook event post) — for the demo, we link back. */
  source_url?: string;
};

export const events: Event[] = [
  {
    slug: "people-first-leadership-webinar-may",
    title: "People-First Leadership: a free 60-minute webinar",
    tagline:
      "How to lead humans, not headcount — without sliding into burnout culture.",
    description: [
      "An open-door session with Coach Tina on the leadership stance she teaches in her premium masterclass — distilled into one practical hour.",
      "We'll walk through the two stances every leader switches between, the four-part coaching conversation script, and how to spot disengagement before it shows up in your engagement survey.",
      "Bring questions. The last 15 minutes are live Q&A. Free for everyone.",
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
    source_url:
      "https://www.facebook.com/tinasiosonn/posts/pfbid0nbR3hLT6eNWtAaTj32yJ1JJtper9hrdPyC6AJtyC1qzhYzcskQUcNiJk1SYNHq1xl",
  },
  {
    slug: "feedback-fluency-free-webinar",
    title: "The Feedback Fluency Lab — free 60-minute live session",
    tagline:
      "Stop sandwiching. Start having real conversations that change behavior.",
    description: [
      "A free live session for managers who keep avoiding the feedback talks they know they need to have.",
      "You'll leave with: the SBIA script for giving direct feedback, the four moves for receiving feedback well, and a practice exercise you can run with your team this week.",
      "Live on Zoom — open Q&A at the end.",
    ],
    kind: "webinar",
    status: "upcoming",
    starts_at: "2026-05-28T19:00:00+08:00",
    duration_minutes: 60,
    location: "Online · Zoom",
    is_online: true,
    capacity: 500,
    registered: 184,
    price: 0,
    host: "Coach Tina Sioson",
    cover_gradient: "from-maroon-800 via-maroon-700 to-maroon-600",
    tags: ["feedback", "managers", "free"],
    source_url:
      "https://www.facebook.com/tinasiosonn/posts/pfbid036Crdbfb2FmoEmXgGxYxqUPXfGfxbXfvTgM8yqwm5dgwkE1BW522uR5p27CPxhCvdl",
  },
  {
    slug: "first-time-manager-free-webinar",
    title: "First-Time Manager: a free 60-minute Zoom webinar",
    tagline:
      "The transition you wish you'd had a manual for — in one focused hour.",
    description: [
      "A free live webinar for individual contributors who just stepped into a manager role (or are about to). Coach Tina walks through how to make the first 90 days about people, not panic.",
      "Topics: running your first 1:1, delegation that develops, coaching vs. directing, and how to be the manager you wish you'd had.",
      "Free. Zoom link is sent to all registrants the day before.",
    ],
    kind: "webinar",
    status: "upcoming",
    starts_at: "2026-05-30T10:00:00+08:00",
    duration_minutes: 60,
    location: "Online · Zoom",
    is_online: true,
    capacity: 500,
    registered: 96,
    price: 0,
    host: "Coach Tina Sioson",
    cover_gradient: "from-cocoa-900 via-maroon-900 to-maroon-700",
    tags: ["first-time manager", "free", "webinar"],
    source_url:
      "https://www.facebook.com/tinasiosonn/posts/pfbid0MdcjrZvsFZ1NACvwMD4ArHsY5MpFato7ijkUWFZTZN7WBWx6Gh6CJqLJ1EEz98j9l",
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
