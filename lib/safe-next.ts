/**
 * Where to go after logging in or registering, from a `?next=` value.
 *
 * Only a path on this site: "https://elsewhere" or "//elsewhere" would
 * turn the log-in page into a way to send someone off-site.
 */
export function safeNext(next: string | null | undefined, fallback = "/dashboard"): string {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\")
    ? next
    : fallback;
}
