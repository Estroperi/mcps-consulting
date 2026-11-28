/**
 * Where to go after logging in or registering, from a `?next=` value.
 * With none, the Home page (client, 28 November 2026); staff are then
 * sent on to their console by middleware.ts.
 *
 * Only a path on this site: "https://elsewhere" or "//elsewhere" would
 * turn the log-in page into a way to send someone off-site.
 */
export function safeNext(next: string | null | undefined, fallback = "/"): string {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\")
    ? next
    : fallback;
}
