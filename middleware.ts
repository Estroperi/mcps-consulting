import { NextResponse, type NextRequest } from "next/server";

/**
 * An admin sees the admin console and nothing else.
 *
 * The client's words: no public viewing for the admin — purely the
 * console. So a signed-in admin who opens any public page (the home
 * page, Services, an old link to an event) is sent to /admin.
 *
 * The role comes from the hint cookie in lib/auth/role-cookie.ts, which
 * is not trusted for access: the admin layout still checks the real
 * session. Left alone on purpose:
 *
 *   /admin      the console itself
 *   /finance    an admin keeps the payment tooling there
 *   /login,     never redirected, so a stale hint can't lock anyone out
 *   /register
 *   /api        route handlers answer for themselves
 */
const ADMIN_ROLES = new Set(["admin", "employee"]);
const OPEN_TO_ADMIN = ["/admin", "/finance", "/login", "/register", "/api"];

export function middleware(req: NextRequest) {
  const role = req.cookies.get("mcps_role")?.value;
  if (!role || !ADMIN_ROLES.has(role)) return NextResponse.next();

  const { pathname } = req.nextUrl;
  if (OPEN_TO_ADMIN.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return NextResponse.next();
  }

  const to = req.nextUrl.clone();
  to.pathname = "/admin";
  to.search = "";
  return NextResponse.redirect(to);
}

export const config = {
  // Pages only: skip Next's own assets and anything that is a file.
  matcher: ["/((?!_next/|favicon|.*\\.[a-zA-Z0-9]+$).*)"],
};
