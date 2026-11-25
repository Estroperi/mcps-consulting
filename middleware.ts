import { NextResponse, type NextRequest } from "next/server";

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

export function middleware(req: NextRequest) {
  const role = req.cookies.get("mcps_role")?.value;
  const home = role ? HOME[role] : undefined;
  if (!role || !home) return NextResponse.next();

  const { pathname } = req.nextUrl;
  if ([...OPEN_TO[role], ...ALWAYS_OPEN].some((p) => under(pathname, p))) {
    return NextResponse.next();
  }

  const to = req.nextUrl.clone();
  to.pathname = home;
  to.search = "";
  return NextResponse.redirect(to);
}

export const config = {
  // Pages only: skip Next's own assets and anything that is a file.
  matcher: ["/((?!_next/|favicon|.*\\.[a-zA-Z0-9]+$).*)"],
};
