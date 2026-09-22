import type { Course } from "@/data/courses";

/**
 * A course as the Learning Hub lists it: one of the seeded eight, or one
 * published from the console (which carries its publish date, and so can
 * be new). Built in lib/catalog.ts; typed here so client components can
 * use it without importing server code.
 */
export type CatalogCourse = Course & {
  /** Set only for console-published courses; drives the NEW badge. */
  publishedAt?: string | null;
  managed?: boolean;
  coverImage?: string | null;
  /** Lesson titles, for a published course's page. */
  lessonTitles?: string[];
};

/**
 * How long a freshly published course keeps its "new" mark.
 *
 * One week — the client's call, on both the admin's list and the
 * customer's Learning Hub. Derived from the publish timestamp rather than stored
 * as a flag. A boolean would need something to come along and clear it —
 * a cron job, or a write on next read — and both are ways for a course
 * to sit marked "new" for a month because the thing that unsets it
 * stopped running. A date and a subtraction cannot fall out of date.
 */
export const NEW_FOR_DAYS = 7;

export function isNewlyPublished(
  publishedAt: string | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!publishedAt) return false;
  const at = new Date(publishedAt).getTime();
  if (Number.isNaN(at)) return false;
  const age = now.getTime() - at;
  // A timestamp in the future is a clock problem, not a new course.
  if (age < 0) return false;
  return age < NEW_FOR_DAYS * 24 * 60 * 60 * 1000;
}

/** "2 days left" — shown to the author, not to learners. */
export function newBadgeRemaining(
  publishedAt: string | null | undefined,
  now: Date = new Date(),
): string | null {
  if (!isNewlyPublished(publishedAt, now)) return null;
  const ends =
    new Date(publishedAt!).getTime() + NEW_FOR_DAYS * 24 * 60 * 60 * 1000;
  const hours = Math.ceil((ends - now.getTime()) / (60 * 60 * 1000));
  if (hours <= 1) return "under an hour left";
  if (hours < 24) return `${hours} hours left`;
  const days = Math.ceil(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} left`;
}
