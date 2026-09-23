/**
 * fetch for Supabase on the server, with Next's Data Cache turned off.
 *
 * Next 14 caches every GET fetch made while a page renders unless told
 * otherwise, and `export const dynamic = "force-dynamic"` does not tell it
 * otherwise — it only stops the page itself being prerendered. A page that
 * reads the login cookie first gets away with it, because the cookie read
 * marks the render as uncacheable. A public page doesn't read the cookie,
 * so its first answer from Supabase was kept for good: the newsletter feed
 * on Vercel went on serving the empty `posts` result it saw on day one, and
 * a post published from the console never reached the customer's side.
 *
 * Every row in this app changes under the reader — bookings, registrants,
 * posts — so no Supabase read is safe to cache. This is passed as the
 * client's fetch so none of them are.
 */
export const noStoreFetch: typeof fetch = (input, init) =>
  fetch(input, { ...init, cache: "no-store" });
