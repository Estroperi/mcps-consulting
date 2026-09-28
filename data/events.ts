/**
 * Events catalog — the Ask Tina Sioson Leadership Webinar Series.
 *
 * Three real sessions taken from Coach Tina's Facebook posts at
 * https://www.facebook.com/tinasiosonn/ — titles, topics, and copy
 * pulled verbatim from each post. The dates are projections, not the
 * posts' own: Sessions 1 and 2 sit on past Thursdays (May and June 2026)
 * so the admin's Archived list has them, and Session 3 is the one
 * upcoming Thursday, the only event a customer sees. Whether an
 * event shows is decided by its start time and seat count at the moment
 * of reading (lib/events-live.ts), not by `status` — move a date and
 * the event moves with it.
 * All sessions are free, on Zoom, 7:00–8:30 PM PHT.
 */

/** Every MCPS event is a webinar. Workshops, trainings and panels were
 *  once separate kinds; the client merged them, since they all run the
 *  same way — free, online, one registration. */
export type EventKind = "webinar";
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
  location: string;
  is_online: boolean;
  /** null = unlimited, otherwise a hard cap */
  capacity: number | null;
  /** preset count of pre-existing registrations (demo only) */
  registered: number;
  host: string;
  cover_gradient: string;
  /** Optional photo cover (overrides the gradient when present). */
  cover_image?: string;
  /** Optional registration link (bit.ly short URL from the FB poster). */
  register_url?: string;
  tags: string[];
  /** External URL (Facebook event post) — for the demo, we link back. */
  source_url?: string;
  /**
   * Posted by the admin from the console and kept in the database, rather
   * than one of the seeded sessions below. Only these can be deleted from
   * the console. See lib/events-live.ts, which merges the two.
   */
  console?: boolean;
};

export const events: Event[] = [
  {
    slug: "individual-contributor-people-manager",
    title: "From Individual Contributor to People Manager",
    tagline:
      "A game-changing one-hour session designed to help you step into leadership with confidence.",
    description: [
      "Perfect for newly promoted leaders and those preparing to lead. Coach Tina walks you through what changes when you stop being a star contributor and start being responsible for other people's growth.",
      "We'll explore: Accountability with Empathy · Building Trust the GenZ Way · Courageous Conversations.",
      "Packed with practical, real-world tips and hacks to manage people effectively. Free. Live on Zoom.",
    ],
    kind: "webinar",
    status: "upcoming",
    starts_at: "2026-05-21T19:00:00+08:00",
    duration_minutes: 60,
    location: "Online · Zoom",
    is_online: true,
    capacity: 500,
    registered: 312,
    host: "Coach Tina Sioson",
    cover_gradient: "from-maroon-800 via-ember-600 to-maroon-900",
    cover_image: "/events/individual-contributor-people-manager.jpg",
    register_url: "https://bit.ly/ASTWebinarSeries",
    tags: ["first-time manager", "free", "webinar"],
    source_url:
      "https://www.facebook.com/tinasiosonn/posts/pfbid0MdcjrZvsFZ1NACvwMD4ArHsY5MpFato7ijkUWFZTZN7WBWx6Gh6CJqLJ1EEz98j9l",
  },
  {
    slug: "personal-leadership",
    title: "Personal Leadership — Session 2 of the Webinar Series",
    tagline:
      "Strengthen your self-leadership. Lead from within — with clarity, confidence, and authenticity.",
    description: [
      "Loved what you learned in Session 1? Get ready for even more insights in Session 2. A 90-minute interactive experience to strengthen your self-leadership.",
      "We'll dive into: Adaptability with Purpose — be dynamic while staying true to your mission · Building from Strengths — leverage what you do best to maximize impact · Creative Empowerment — lead with confidence and authenticity.",
      "Whether you're navigating transitions, leading a team, or stepping into a new role, this session will help you lead from within. Free. Live on Zoom.",
    ],
    kind: "webinar",
    status: "upcoming",
    starts_at: "2026-06-18T19:00:00+08:00",
    duration_minutes: 90,
    location: "Online · Zoom",
    is_online: true,
    capacity: 500,
    registered: 184,
    host: "Coach Tina Sioson",
    cover_gradient: "from-maroon-900 via-maroon-800 to-cocoa-900",
    cover_image: "/events/personal-leadership.jpg",
    register_url: "https://bit.ly/ATSJuly24",
    tags: ["self-leadership", "free", "webinar"],
    source_url:
      "https://www.facebook.com/tinasiosonn/posts/pfbid036Crdbfb2FmoEmXgGxYxqUPXfGfxbXfvTgM8yqwm5dgwkE1BW522uR5p27CPxhCvdl",
  },
  {
    slug: "leading-teams",
    title: "Leading Teams — Session 3 of the Webinar Series",
    tagline:
      "Powerful, practical leadership tools for the third session of the Ask Tina Sioson Leadership Webinar Series.",
    description: [
      "The third session of our Leadership Webinar Series with Coach Tina Sioson. Get ready to explore powerful and practical leadership tools.",
      "We'll cover: Agile Gen Z Leadership · Bridging through Feedback · Coaching with Curiosity.",
      "These are the essential skills we all need for leading teams effectively. Free. Live on Zoom.",
    ],
    kind: "webinar",
    status: "upcoming",
    starts_at: "2026-10-22T19:00:00+08:00",
    duration_minutes: 90,
    location: "Online · Zoom",
    is_online: true,
    capacity: 500,
    registered: 96,
    host: "Coach Tina Sioson",
    cover_gradient: "from-maroon-700 via-cocoa-700 to-cocoa-900",
    cover_image: "/events/leading-teams.jpg",
    register_url: "https://bit.ly/ATSAugust28",
    tags: ["leading-teams", "free", "webinar"],
    source_url:
      "https://www.facebook.com/tinasiosonn/posts/pfbid0nbR3hLT6eNWtAaTj32yJ1JJtper9hrdPyC6AJtyC1qzhYzcskQUcNiJk1SYNHq1xl",
  },
];

export function getEvent(slug: string): Event | undefined {
  return events.find((e) => e.slug === slug);
}

/**
 * Not yet started, soonest first. Seat counts need the store, so the full
 * rule — hide once started *or* full — lives in lib/events-live.ts; this
 * synchronous version is for places that can only check the clock, like
 * Clairéa's replies.
 */
export function upcomingEvents(now: Date = new Date()): Event[] {
  return [...events]
    .filter((e) => e.status === "upcoming" && new Date(e.starts_at).getTime() > now.getTime())
    .sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime());
}

/**
 * Format an event's start datetime as "Thu, Oct 22, 2026 · 7:00 PM PHT".
 *
 * With the year, since the Archived list spans more than one; and read in
 * Manila time, since the server's clock is UTC and would otherwise print
 * a 7 PM webinar as 11 AM.
 */
export function formatEventDate(iso: string): string {
  const d = new Date(iso);
  const date = d.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "Asia/Manila",
  });
  const time = d.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Manila",
  });
  return `${date} · ${time} PHT`;
}
