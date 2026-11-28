"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { IconChevronDown, IconArrowRight } from "@/components/icons/Icon";
import { cn } from "@/lib/utils";
import { isAuthPath } from "@/lib/site";

export type SiteUser = {
  id: string;
  email: string;
  name?: string;
  role: "admin" | "employee" | "client" | "accountant";
};

/**
 * Who is signed in, for the header.
 *
 * - Asks /api/auth/me on mount + on every pathname change so the menu
 *   updates after sign-in / sign-out without a full reload.
 * - Works in both Supabase mode and demo-cookie mode — the server
 *   resolves identity for both transparently.
 */
export function useSiteUser(): { user: SiteUser | null; loaded: boolean } {
  const pathname = usePathname();
  const [user, setUser] = React.useState<SiteUser | null>(null);
  const [loaded, setLoaded] = React.useState(false);

  // Fetch identity. Re-fetches on path change so login/logout reflect immediately.
  React.useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (cancelled) return;
        setUser((j?.user as SiteUser | null) ?? null);
        setLoaded(true);
      })
      .catch(() => {
        if (cancelled) return;
        setUser(null);
        setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  return { user, loaded };
}

/**
 * Header account widget: Log in / Sign up for guests, and for a customer
 * their name and email at the top, then Manage profile (which opens My
 * profile) and Log out — "View my profile" went on 11 October 2026.
 */
export function AuthMenu({ user, loaded }: { user: SiteUser | null; loaded: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = React.useState(false);

  // Close dropdown on route change.
  React.useEffect(() => setOpen(false), [pathname]);

  // Admin and accountant work in their consoles only — the client asked
  // for no public viewing on either account. middleware.ts does this on
  // the server once the role hint is set; this covers the very first
  // page after signing in, before it is.
  React.useEffect(() => {
    if (!user) return;
    // Not on the account screens: a password-reset link signs the person
    // in, and sending an admin to the console from there would take them
    // away before they'd chosen the new password.
    if (isAuthPath(pathname)) return;
    if (user.role === "admin" || user.role === "employee") router.replace("/admin");
    else if (user.role === "accountant") router.replace("/finance");
  }, [user, router, pathname]);

  if (!loaded) return null;

  if (!user) {
    const nextParam = authNext(pathname);
    // On the Log in page the Log in button goes, and on the Register page
    // the Sign up button (client, 9 November 2026).
    return (
      <div className="hidden lg:flex items-center gap-2">
        {pathname !== "/login" ? (
          <Link
            href={`/login${nextParam}`}
            className="rounded-full border border-cocoa-700/15 bg-bone-50 px-4 py-2 text-sm font-medium text-ink-900 transition hover:border-maroon-700/40 hover:text-maroon-800"
          >
            Log in
          </Link>
        ) : null}
        {pathname !== "/register" ? (
          <Link
            href={`/register${nextParam}`}
            className="rounded-full bg-maroon-800 px-4 py-2 text-sm font-medium text-cream-50 shadow-soft transition hover:-translate-y-0.5 hover:bg-maroon-700"
          >
            Sign up
          </Link>
        ) : null}
      </div>
    );
  }

  const isAdmin = user.role === "admin" || user.role === "employee";
  const isAccountant = user.role === "accountant";
  // Anyone with a back-office console gets the gradient avatar + role pill.
  const isStaff = isAdmin || isAccountant;

  return (
    <div className="hidden lg:flex">
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={`Account menu, ${user.name ?? user.email}`}
          className="flex items-center gap-2 rounded-full border border-cocoa-700/15 bg-bone-50 px-2 py-1.5 text-sm shadow-soft transition hover:border-maroon-700/40"
        >
          <span
            className={cn(
              "grid h-7 w-7 place-items-center rounded-full font-display text-xs",
              isStaff
                ? "bg-gradient-brand text-cream-50"
                : "bg-maroon-100 text-maroon-800",
            )}
          >
            {initials(user.name ?? user.email)}
          </span>
          <span className="hidden max-w-[8rem] truncate text-ink-900 xl:inline">
            {user.name ?? user.email.split("@")[0]}
          </span>
          {isStaff ? (
            <span className="hidden rounded-full bg-maroon-50 px-2 py-0.5 text-[0.7rem] font-bold uppercase tracking-[0.1em] text-maroon-800 xl:inline">
              {user.role}
            </span>
          ) : null}
          <IconChevronDown
            className={cn(
              "h-4 w-4 text-ink-400 transition-transform",
              open && "rotate-180",
            )}
          />
        </button>

        <AnimatePresence>
          {open ? (
            <motion.div
              initial={{ opacity: 0, y: -6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.97 }}
              transition={{ duration: 0.18 }}
              className="absolute right-0 top-12 w-60 overflow-hidden rounded-2xl border border-cocoa-700/8 bg-bone-50 shadow-warm-glow"
              role="menu"
            >
              {isStaff ? (
                <div className="border-b border-cocoa-700/5 px-4 py-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.1em] text-ink-400">
                    Signed in as
                  </p>
                  <p className="truncate text-sm text-ink-900">{user.email}</p>
                </div>
              ) : (
                // Who is signed in — no "View my profile" link under it any
                // more: Manage profile and Log out are the menu (client, 11
                // October 2026), and Manage profile opens My profile.
                <div className="flex items-center gap-3 border-b border-cocoa-700/5 px-4 py-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-maroon-100 font-display text-xs text-maroon-800">
                    {initials(user.name ?? user.email)}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-ink-900">
                      {user.name ?? user.email.split("@")[0]}
                    </span>
                    <span className="block truncate text-xs text-ink-400">{user.email}</span>
                  </span>
                </div>
              )}
              {isStaff ? null : (
                <div className="p-1.5">
                  <MenuItem href="/dashboard/manage-profile">Manage profile</MenuItem>
                </div>
              )}
              <form
                action="/api/auth/signout"
                method="post"
                className="border-t border-cocoa-700/5 p-1.5"
              >
                <button
                  type="submit"
                  onClick={() => router.refresh()}
                  className="block w-full rounded-xl px-3 py-2 text-left text-sm text-maroon-800 hover:bg-maroon-50"
                >
                  Log out
                </button>
              </form>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  );
}

export function MenuItem({
  href,
  children,
  highlight,
}: {
  href: string;
  children: React.ReactNode;
  highlight?: boolean;
}) {
  return (
    <Link
      href={href}
      role="menuitem"
      className={cn(
        "group flex items-center justify-between rounded-xl px-3 py-2 text-sm transition",
        highlight
          ? "font-medium text-maroon-800 hover:bg-maroon-50"
          : "text-ink-900 hover:bg-maroon-50 hover:text-maroon-800",
      )}
    >
      <span>{children}</span>
      <IconArrowRight className="h-4 w-4 -translate-x-1 opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" />
    </Link>
  );
}

/**
 * The ?next= a Log in / Sign up link carries: back to the page the
 * visitor was on. From the account screens themselves the ?next= they
 * already have is passed along instead (with the page's own name as
 * "next", Log in's Sign up button would land the new customer on /login
 * after registering).
 */
export function authNext(pathname: string | null): string {
  if (!pathname || pathname === "/") return "";
  if (pathname === "/login" || pathname === "/register") {
    if (typeof window === "undefined") return "";
    const n = new URLSearchParams(window.location.search).get("next");
    return n ? `?next=${encodeURIComponent(n)}` : "";
  }
  return `?next=${encodeURIComponent(pathname)}`;
}

export function initials(s: string): string {
  return s
    .split(/\s+|@/)
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}
