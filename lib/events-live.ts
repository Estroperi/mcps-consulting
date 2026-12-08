import "server-only";
import { events as seeded, type Event } from "@/data/events";
import { ConsoleEvents, EventRegistrations, type ConsoleEventRow } from "@/lib/db/store";

/**
 * Whether an event can still be joined, read off the clock and the
 * registrant count rather than a status someone has to remember to flip.
 *
 * The client's rule: once an event starts, or fills before it starts, it
 * disappears from the customer's side on its own, and the admin finds it
 * under Archived instead. A stored "upcoming" flag could never do that —
 * every event on the site was still marked upcoming months after it ran.
 *
 *   open    — in the future, with seats
 *   full    — in the future, but every seat is taken
 *   started — its start time has passed (which includes finished)
 */
export type EventState = "open" | "full" | "started";

export type LiveEvent = {
  event: Event;
  /** Registrations saved through the site. */
  live: number;
  /** What the public page shows: the seeded count plus the live ones. */
  taken: number;
  state: EventState;
};

/** The look an event posted from the console gets when it has no pubmat. */
const CONSOLE_GRADIENT = "from-maroon-800 via-ember-600 to-maroon-900";

/** An event the admin posted, in the shape the seeded ones have. */
function fromConsole(row: ConsoleEventRow): Event {
  const location = row.location.trim() || "Online · Zoom";
  return {
    slug: row.slug,
    title: row.title,
    tagline: row.tagline,
    description: row.description
      .split(/\n\s*\n/)
      .map((p) => p.replace(/\s*\n\s*/g, " ").trim())
      .filter(Boolean),
    kind: "webinar",
    status: "upcoming",
    starts_at: row.starts_at,
    duration_minutes: row.duration_minutes,
    location,
    is_online: /online|zoom|meet|teams|youtube|webinar/i.test(location),
    capacity: row.capacity,
    // No borrowed social proof: the count is the real registrations.
    registered: 0,
    host: row.host,
    cover_gradient: CONSOLE_GRADIENT,
    cover_image: row.has_cover ? `/api/events/${row.slug}/cover` : undefined,
    tags: ["free", "webinar"],
    console: true,
  };
}

/**
 * Every event: the seeded sessions in data/events.ts and the ones the admin
 * posted from the console. A console event can never take a seeded slug —
 * ConsoleEvents.create reserves them — but if one ever did, the seeded
 * event wins so its links keep working.
 */
export async function allEvents(): Promise<Event[]> {
  const posted = await ConsoleEvents.list().catch(() => []);
  const taken = new Set(seeded.map((e) => e.slug));
  return [...seeded, ...posted.filter((r) => !taken.has(r.slug)).map(fromConsole)];
}

/** One event by slug, seeded or posted. */
export async function findEvent(slug: string): Promise<Event | undefined> {
  return (await allEvents()).find((e) => e.slug === slug);
}

export function stateOf(event: Event, live: number, now: Date = new Date()): EventState {
  if (event.status === "cancelled" || event.status === "completed") return "started";
  if (new Date(event.starts_at).getTime() <= now.getTime()) return "started";
  if (event.capacity != null && event.registered + live >= event.capacity) return "full";
  return "open";
}

export async function liveEvents(now: Date = new Date()): Promise<LiveEvent[]> {
  const list = await allEvents();
  const rows = await Promise.all(
    list.map(async (event) => {
      const live = await EventRegistrations.countForEvent(event.slug);
      return { event, live, taken: event.registered + live, state: stateOf(event, live, now) };
    }),
  );
  return rows.sort(
    (a, b) => new Date(a.event.starts_at).getTime() - new Date(b.event.starts_at).getTime(),
  );
}

/**
 * What a customer may see and register for, soonest first. Each event's
 * `registered` is the public count here: seeded plus real registrations,
 * so the Events cards show sign-ups (8 December 2026).
 */
export async function openEvents(now: Date = new Date()): Promise<Event[]> {
  return (await liveEvents(now))
    .filter((r) => r.state === "open")
    .map((r) => ({ ...r.event, registered: r.taken }));
}

export async function liveEvent(slug: string, now: Date = new Date()): Promise<LiveEvent | null> {
  return (await liveEvents(now)).find((r) => r.event.slug === slug) ?? null;
}
