import { NextResponse, type NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";

/**
 * Staff see their console and nothing else.
 *
 * The client's words: no public viewing for the admin — purely the
 * console — and the same for the accountant. So a signed-in admin who
 * opens any public page (the home page, Services, an old link to an
 * event) is sent to /admin, and an accountant to /finance.
 *
 * The role comes from the hint cookie in lib/auth/role-cookie.ts, which
 * is not trusted for access: each console's layout still checks the real
 * session. Left alone on purpose:
 *
 *   the console itself (and /finance for an admin, who keeps the
 *                       payment tooling there)
 *   /login, /register,  never redirected, so a stale hint can't lock
 *   /forgot-password,   anyone out — and a reset link, which signs the
 *   /reset-password     person in before they choose a new password,
 *                       has to reach its page whatever their role
 *   /api                route handlers answer for themselves
 */
const HOME: Record<string, string> = {
  admin: "/admin",
  employee: "/admin",
  accountant: "/finance",
};

const OPEN_TO: Record<string, string[]> = {
  admin: ["/admin", "/finance"],
  employee: ["/admin", "/finance"],
  accountant: ["/finance"],
};

const ALWAYS_OPEN = ["/login", "/register", "/forgot-password", "/reset-password", "/api", "/payment-complete"];

const under = (pathname: string, p: string) => pathname === p || pathname.startsWith(`${p}/`);

/**
 * Keep the Supabase sign-in fresh.
 *
 * The access token lasts an hour. Pages (Server Components) may not write
 * cookies, so without this a page would refresh the token but could not
 * save the new one; the browser kept sending the old refresh token,
 * Supabase saw it used twice, treated that as theft and ended the session.
 * People were logged out at random, on any account. Refreshing here,
 * where cookies can be written, is the pattern Supabase documents.
 */
async function refreshSession(req: NextRequest): Promise<NextResponse> {
  let res = NextResponse.next({ request: req });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  // Demo mode, or nobody signed in: nothing to refresh.
  if (!url || !anon || !req.cookies.getAll().some((c) => c.name.startsWith("sb-"))) return res;

  const sb = createServerClient(url, anon, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list: { name: string; value: string; options: CookieOptions }[]) => {
        list.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
      },
    },
  });
  // getSession reads the cookie and only calls Supabase when the token has
  // expired, so most requests pay nothing. Pages still verify with getUser.
  await sb.auth.getSession().catch(() => {});
  return res;
}

export async function middleware(req: NextRequest) {
  const res = await refreshSession(req);

  const role = req.cookies.get("mcps_role")?.value;
  const home = role ? HOME[role] : undefined;
  if (!role || !home) return res;

  const { pathname } = req.nextUrl;
  if ([...OPEN_TO[role], ...ALWAYS_OPEN].some((p) => under(pathname, p))) {
    return res;
  }

  const to = req.nextUrl.clone();
  to.pathname = home;
  to.search = "";
  const out = NextResponse.redirect(to);
  // Carry any refreshed sign-in cookies over to the redirect.
  res.cookies.getAll().forEach((c) => out.cookies.set(c));
  return out;
}

export const config = {
  // Pages only: skip Next's own assets and anything that is a file.
  matcher: ["/((?!_next/|favicon|.*\\.[a-zA-Z0-9]+$).*)"],
};
