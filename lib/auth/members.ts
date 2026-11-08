import "server-only";
import { redirect } from "next/navigation";
import { getCurrentUser, type CurrentUser } from "@/lib/auth";

/**
 * Events and Appointment are for signed-in customers only (client,
 * 9 November 2026: "remove the event and appointment … for public
 * viewing; it will only show once the customer is already logged in").
 * The header hides the two tabs from guests (navFor in lib/site.ts);
 * this sends a guest who opens one of the pages anyway — an old link, a
 * shared URL — to Log In, and back here afterwards.
 *
 * Staff never get this far: middleware.ts sends them to their console.
 */
export async function requireMember(next: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}
