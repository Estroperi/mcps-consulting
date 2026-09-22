import { cookies } from "next/headers";

/**
 * A routing hint, not a credential.
 *
 * The client asked that an admin see only the admin console — no public
 * pages. middleware.ts enforces that, and middleware runs before any page
 * and can't afford to ask Supabase who the visitor is on every request.
 * So wherever the server does resolve the user (signing in, the identity
 * probe every page's header makes), it leaves the role here, and the
 * middleware reads it.
 *
 * Nothing trusts it for access. A forged "admin" value gets a visitor
 * bounced to /admin, where the admin layout checks the real session and
 * sends them to log in. The worst a stale or faked cookie can do is
 * redirect someone, and /login and /register are never redirected, so
 * there is always a way back in.
 */
export const ROLE_COOKIE = "mcps_role";

const THIRTY_DAYS_S = 30 * 24 * 60 * 60;

/** Call from a route handler, where cookies can be written. */
export function writeRoleCookie(role: string | null | undefined): void {
  const jar = cookies();
  if (!role) {
    if (jar.get(ROLE_COOKIE)) jar.set(ROLE_COOKIE, "", { path: "/", maxAge: 0 });
    return;
  }
  if (jar.get(ROLE_COOKIE)?.value === role) return;
  jar.set(ROLE_COOKIE, role, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: THIRTY_DAYS_S,
  });
}
