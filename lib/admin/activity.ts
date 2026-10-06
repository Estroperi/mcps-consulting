import "server-only";
import {
  Subscribers,
  EventRegistrations,
  Bookings,
  Enrollments,
  ContactRequests,
  NewsletterComments,
  namesForUsers,
  recentAccounts,
  recentDeletions,
} from "@/lib/db/store";
import { allEvents } from "@/lib/events-live";
import { fullCatalog } from "@/lib/catalog";
import { allPosts } from "@/lib/newsletter";
import { bookingStatus } from "@/lib/appointments";
import { formatManila } from "@/lib/time/manila";

/**
 * What the admin's bell shows: everything a customer does that the admin
 * looks after. Somebody made an account, subscribed, registered for an
 * event, asked for an appointment, enrolled in a course, sent an inquiry
 * (from the contact page or through Clairéa), or left feedback on a post.
 *
 * It began as the client's list of four. Their review of 29 September 2026
 * asked for all of it — "like when someone sends an inquiry" — so the
 * inquiries, the feedback and the new accounts came in beside them. The
 * list of 7 October 2026 added a customer deleting their account.
 *
 * Payments are still not here. They are the accountant's: the admin can't
 * open the finance console, so a payment line would lead nowhere.
 *
 * Nothing is written to make this feed. Each item is read from the table
 * the thing already lives in, so the bell can never disagree with the
 * page it links to, and a new kind of record can't quietly go missing
 * because nobody remembered to push a notification for it.
 */

export type ActivityKind =
  | "signed_up"
  | "account_deleted"
  | "subscribed"
  | "event_registered"
  | "booking_requested"
  | "enrolled"
  | "inquiry"
  | "commented";

export type Activity = {
  /** Stable across reads — the read/unread state is kept against it. */
  id: string;
  kind: ActivityKind;
  /** Who did it, as the feed names them. */
  name: string;
  email?: string;
  /** Everything after the name: "registered for “Leading Teams”". */
  text: string;
  /** A short tag under the line: the course's category, the booking's slot. */
  meta?: string;
  href: string;
  at: string;
};

const PER_SOURCE = 25;

/** "maria.santos@x.com" → "maria.santos", for a subscriber with no name. */
function fromEmail(email: string): string {
  return email.split("@")[0] || email;
}

/** The inquiry reasons as the Inquiries page words them. */
const REASON: Record<string, string> = {
  consult: "Consulting",
  training: "Training",
  speaking: "Speaking",
  media: "Media",
  other: "Other",
};

/** A booking's state in the console's words — "approved", never "confirmed". */
const BOOKING_WORD: Record<string, string> = {
  pending: "pending",
  confirmed: "approved",
  rejected: "rejected",
  cancelled: "cancelled",
  completed: "completed",
  expired: "expired",
};

/** Compared as instants: the tables write "+00:00" and the file store "Z". */
const time = (iso: string) => new Date(iso).getTime();

const newest = <T>(list: T[], at: (x: T) => string) =>
  [...list].sort((a, b) => time(at(b)) - time(at(a))).slice(0, PER_SOURCE);

export async function adminActivity(limit = 40): Promise<Activity[]> {
  const [accounts, deletions, subs, regs, bookings, enrolments, inquiries, comments, catalog, posts, eventList] =
    await Promise.all([
      recentAccounts(PER_SOURCE).catch(() => []),
      recentDeletions(PER_SOURCE).catch(() => []),
      Subscribers.list().catch(() => []),
      EventRegistrations.listRecent(PER_SOURCE).catch(() => []),
      Bookings.listAll().catch(() => []),
      Enrollments.listRecent(PER_SOURCE).catch(() => []),
      ContactRequests.list().catch(() => []),
      NewsletterComments.listAll().catch(() => []),
      fullCatalog().catch(() => []),
      allPosts().catch(() => []),
      allEvents().catch(() => []),
    ]);

  const names = await namesForUsers(enrolments.map((e) => e.user_id)).catch(
    () => new Map<string, string>(),
  );
  const courseById = new Map(catalog.map((c) => [c.id, c]));
  const postTitle = new Map(posts.map((p) => [p.slug, p.title]));
  // Seeded and posted events alike, so a registration names its event.
  const eventTitle = new Map(eventList.map((e) => [e.slug, e.title]));
  const now = Date.now();

  const items: Activity[] = [];

  for (const a of accounts) {
    items.push({
      id: `acct:${a.id}`,
      kind: "signed_up",
      name: a.name ?? "A new customer",
      text: "created an account",
      href: "/admin/accounts",
      at: a.created_at,
    });
  }

  for (const a of deletions) {
    items.push({
      id: `deleted:${a.id}`,
      kind: "account_deleted",
      name: a.name ?? (a.email ? fromEmail(a.email) : "A customer"),
      email: a.email ?? undefined,
      text: "deleted their account",
      href: "/admin/accounts?tab=deleted",
      at: a.deleted_at,
    });
  }

  for (const s of newest(subs, (x) => x.created_at)) {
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
    items.push({
      id: `reg:${r.id}`,
      kind: "event_registered",
      name: r.name || fromEmail(r.email),
      email: r.email,
      text: `registered for “${eventTitle.get(r.event_slug) ?? r.event_slug}”`,
      href: `/admin/events/${r.event_slug}`,
      at: r.created_at,
    });
  }

  for (const b of newest(
    bookings.filter((b) => Boolean(b.created_at)),
    (x) => x.created_at,
  )) {
    const when = formatManila(b.scheduled_at, {
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
    const status = bookingStatus(b, now);
    items.push({
      id: `bkg:${b.id}`,
      kind: "booking_requested",
      name: b.name || fromEmail(b.email),
      email: b.email,
      text: "requested an appointment",
      meta: `${when} · ${BOOKING_WORD[status] ?? status}`,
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
      meta: course?.category,
      href: "/admin/courses",
      at: e.enrolled_at,
    });
  }

  for (const c of newest(inquiries, (x) => x.created_at)) {
    items.push({
      id: `inq:${c.id}`,
      kind: "inquiry",
      name: c.name || fromEmail(c.email),
      email: c.email,
      text: c.source === "clairea" ? "sent an inquiry through Clairéa" : "sent an inquiry",
      meta: REASON[c.reason] ?? undefined,
      href: "/admin/contacts",
      at: c.created_at,
    });
  }

  for (const c of newest(comments, (x) => x.created_at)) {
    items.push({
      id: `cmt:${c.id}`,
      kind: "commented",
      name: c.author_name || (c.author_email ? fromEmail(c.author_email) : "A reader"),
      email: c.author_email,
      text: `left feedback on “${postTitle.get(c.post_slug) ?? c.post_slug}”`,
      href: `/admin/newsletter/${c.post_slug}#feedback`,
      at: c.created_at,
    });
  }

  return items
    .filter((i) => !Number.isNaN(time(i.at)))
    .sort((a, b) => time(b.at) - time(a.at))
    .slice(0, limit);
}
