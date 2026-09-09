/**
 * How long a freshly published course keeps its "new" mark.
 *
 * Three days, and derived from the publish timestamp rather than stored
 * as a flag. A boolean would need something to come along and clear it —
 * a cron job, or a write on next read — and both are ways for a course
 * to sit marked "new" for a month because the thing that unsets it
 * stopped running. A date and a subtraction cannot fall out of date.
 */
export const NEW_FOR_DAYS = 3;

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
