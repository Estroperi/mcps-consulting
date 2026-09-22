import "server-only";
import { events, type Event } from "@/data/events";
import { EventRegistrations } from "@/lib/db/store";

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

export function stateOf(event: Event, live: number, now: Date = new Date()): EventState {
  if (event.status === "cancelled" || event.status === "completed") return "started";
  if (new Date(event.starts_at).getTime() <= now.getTime()) return "started";
  if (event.capacity != null && event.registered + live >= event.capacity) return "full";
  return "open";
}

export async function liveEvents(now: Date = new Date()): Promise<LiveEvent[]> {
  const rows = await Promise.all(
    events.map(async (event) => {
      const live = await EventRegistrations.countForEvent(event.slug);
      return { event, live, taken: event.registered + live, state: stateOf(event, live, now) };
    }),
  );
  return rows.sort(
    (a, b) => new Date(a.event.starts_at).getTime() - new Date(b.event.starts_at).getTime(),
  );
}

/** What a customer may see and register for, soonest first. */
export async function openEvents(now: Date = new Date()): Promise<Event[]> {
  return (await liveEvents(now)).filter((r) => r.state === "open").map((r) => r.event);
}

export async function liveEvent(slug: string, now: Date = new Date()): Promise<LiveEvent | null> {
  return (await liveEvents(now)).find((r) => r.event.slug === slug) ?? null;
}
