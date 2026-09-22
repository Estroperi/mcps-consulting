import "server-only";
import {
  Subscribers,
  EventRegistrations,
  Bookings,
  Enrollments,
  namesForUsers,
} from "@/lib/db/store";
import { getEvent } from "@/data/events";
import { fullCatalog } from "@/lib/catalog";

/**
 * What the admin's bell shows.
 *
 * Four things and only four, the client's list: somebody subscribed,
 * somebody registered for an event, somebody asked for an appointment,
 * somebody enrolled in a course (free or premium). Payments are
 * deliberately not here — a premium enrolment already says the money
 * came in, and the accountant has the ledger.
 *
 * Nothing is written to make this feed. Each item is read from the table
 * the thing already lives in, so the bell can never disagree with the
 * page it links to, and a new kind of record can't quietly go missing
 * because nobody remembered to push a notification for it.
 */

export type ActivityKind = "subscribed" | "event_registered" | "booking_requested" | "enrolled";

export type Activity = {
  /** Stable across reads — the read/unread state is kept against it. */
  id: string;
  kind: ActivityKind;
  /** Who did it, as the feed names them. */
  name: string;
  email?: string;
  /** Everything after the name: "registered for “Leading Teams”". */
  text: string;
  /** A short tag under the line: the course tier, the booking's slot. */
  meta?: string;
  href: string;
  at: string;
};

const PER_SOURCE = 25;

/** "maria.santos@x.com" → "maria.santos", for a subscriber with no name. */
function fromEmail(email: string): string {
  return email.split("@")[0] || email;
}

export async function adminActivity(limit = 40): Promise<Activity[]> {
  const [subs, regs, bookings, enrolments, catalog] = await Promise.all([
    Subscribers.list().catch(() => []),
    EventRegistrations.listRecent(PER_SOURCE).catch(() => []),
    Bookings.listAll().catch(() => []),
    Enrollments.listRecent(PER_SOURCE).catch(() => []),
    fullCatalog().catch(() => []),
  ]);

  const names = await namesForUsers(enrolments.map((e) => e.user_id)).catch(
    () => new Map<string, string>(),
  );
  const courseById = new Map(catalog.map((c) => [c.id, c]));

  const items: Activity[] = [];

  for (const s of [...subs]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, PER_SOURCE)) {
    items.push({
      id: `sub:${s.id}`,
      kind: "subscribed",
      name: s.name || fromEmail(s.email),
      email: s.email,
      text: "subscribed to the newsletter",
      href: "/admin/newsletter#subscribers",
      at: s.created_at,
    });
  }

  for (const r of regs) {
    const event = getEvent(r.event_slug);
    items.push({
      id: `reg:${r.id}`,
      kind: "event_registered",
      name: r.name || fromEmail(r.email),
      email: r.email,
      text: `registered for “${event?.title ?? r.event_slug}”`,
      href: `/admin/events/${r.event_slug}`,
      at: r.created_at,
    });
  }

  for (const b of [...bookings]
    .filter((b) => Boolean(b.created_at))
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, PER_SOURCE)) {
    const when = new Date(b.scheduled_at).toLocaleString("en-US", {
      timeZone: "Asia/Manila",
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
    items.push({
      id: `bkg:${b.id}`,
      kind: "booking_requested",
      name: b.name || fromEmail(b.email),
      email: b.email,
      text: "requested an appointment",
      meta: `${when} · ${b.status}`,
      href: "/admin/bookings",
      at: b.created_at,
    });
  }

  for (const e of enrolments) {
    const course = courseById.get(e.course_id);
    items.push({
      id: `enr:${e.id}`,
      kind: "enrolled",
      name: names.get(e.user_id) ?? "A learner",
      text: `enrolled in “${course?.title ?? e.course_id}”`,
      meta: course ? (course.tier === "premium" ? "Premium course" : "Free course") : undefined,
      href: "/admin/courses",
      at: e.enrolled_at,
    });
  }

  return items
    .filter((i) => !Number.isNaN(new Date(i.at).getTime()))
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, limit);
}
