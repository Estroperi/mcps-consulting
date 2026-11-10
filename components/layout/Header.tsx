"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { isAuthPath, navFor, site } from "@/lib/site";
import { cn } from "@/lib/utils";
import {
  IconLogomark,
  IconMenu,
  IconClose,
  IconArrowRight,
} from "@/components/icons/Icon";
import { AuthMenu, useSiteUser, initials, authNext, type SiteUser } from "@/components/layout/AuthMenu";

/**
 * Sticky header with animated tab pill, scroll-aware backdrop,
 * and a slide-down mobile menu. Modular: nav items come from `lib/site.ts`.
 */
export function Header() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = React.useState(false);
  const [open, setOpen] = React.useState(false);
  const { user, loaded } = useSiteUser();
  // Logging in, registering and resetting a password show no navigation
  // bar: just the logo and the way to the other account screen (client,
  // 10 November 2026).
  const authScreen = isAuthPath(pathname);

  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close mobile sheet on route change.
  React.useEffect(() => setOpen(false), [pathname]);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-all duration-300",
        scrolled
          ? "border-b border-ink-900/5 bg-cream-50/85 shadow-soft backdrop-blur-xl"
          : "bg-transparent",
      )}
    >
      <div className="container-x flex h-16 items-center justify-between md:h-20">
        <Link
          href="/"
          className="group flex items-center gap-2.5"
          aria-label={site.name}
        >
          <IconLogomark className="h-9 w-9 transition-transform group-hover:rotate-[-6deg]" />
          <div className="leading-none">
            <span className="block font-display text-lg font-semibold tracking-tight text-ink-900">
              MCPS
            </span>
            <span className="block text-[0.625rem] uppercase tracking-[0.22em] text-maroon-800">
              Consulting
            </span>
          </div>
        </Link>

        {authScreen ? (
          <AuthSwitch pathname={pathname} user={user} loaded={loaded} />
        ) : (
          <>
            <DesktopNav pathname={pathname} signedIn={loaded && !!user} />

            <AuthMenu user={user} loaded={loaded} />

            <button
              type="button"
              aria-label="Open menu"
              aria-expanded={open}
              className="lg:hidden -mr-2 rounded-full p-2 text-ink-900"
              onClick={() => setOpen((v) => !v)}
            >
              {open ? (
                <IconClose className="h-6 w-6" />
              ) : (
                <IconMenu className="h-6 w-6" />
              )}
            </button>
          </>
        )}
      </div>

      <AnimatePresence>
        {open && !authScreen ? <MobileSheet pathname={pathname} user={loaded ? user : undefined} /> : null}
      </AnimatePresence>
    </header>
  );
}

/* ─── Account screens: the other screen's button, nothing else ───────────── */
/**
 * On Log In this is "Sign up", on Register "Log in", and on the password
 * screens "Log in". It replaces the "New here? / Already have an account?"
 * lines the client took off the forms, so it shows at every screen width.
 */
function AuthSwitch({ pathname, user, loaded }: { pathname: string; user: SiteUser | null; loaded: boolean }) {
  if (!loaded || user) return null;
  const next = authNext(pathname);
  const toRegister = pathname === "/login";
  return (
    <Link
      href={toRegister ? `/register${next}` : `/login${next}`}
      className={cn(
        "rounded-full px-4 py-2 text-sm font-medium transition",
        toRegister
          ? "bg-maroon-800 text-cream-50 shadow-soft hover:-translate-y-0.5 hover:bg-maroon-700"
          : "border border-cocoa-700/15 bg-bone-50 text-ink-900 hover:border-maroon-700/40 hover:text-maroon-800",
      )}
    >
      {toRegister ? "Sign up" : "Log in"}
    </Link>
  );
}

/* ─── Desktop tab nav with sliding pill highlight ────────────────────────── */
function DesktopNav({ pathname, signedIn }: { pathname: string; signedIn: boolean }) {
  const [hovered, setHovered] = React.useState<string | null>(null);

  return (
    <nav
      aria-label="Primary"
      className="hidden lg:flex items-center gap-1 rounded-full border border-ink-900/8 bg-blush-50/70 px-1.5 py-1.5 shadow-soft backdrop-blur-md"
      onMouseLeave={() => setHovered(null)}
    >
      {navFor(signedIn).map((item) => {
        const active =
          item.href === "/"
            ? pathname === "/"
            : pathname.startsWith(item.href);

        const isHighlighted = hovered === item.href || (!hovered && active);

        return (
          <Link
            key={item.href}
            href={item.href}
            onMouseEnter={() => setHovered(item.href)}
            className="relative isolate rounded-full px-4 py-2 text-sm font-medium text-ink-900 transition-colors"
          >
            {isHighlighted ? (
              <motion.span
                layoutId="nav-pill"
                transition={{ type: "spring", stiffness: 380, damping: 30 }}
                className="absolute inset-0 -z-10 rounded-full bg-maroon-800"
              />
            ) : null}
            <span
              className={cn(
                "transition-colors",
                isHighlighted ? "text-cream-50" : "text-ink-900",
              )}
            >
              {item.label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}

/* ─── Mobile slide-down menu ─────────────────────────────────────────────── */
function MobileSheet({ pathname, user }: { pathname: string; user: SiteUser | null | undefined }) {
  return (
    <motion.div
      key="sheet"
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className="lg:hidden"
    >
      <div className="border-b border-ink-900/10 bg-cream-50/95 px-6 pb-6 pt-2 shadow-soft backdrop-blur-xl">
        <ul className="flex flex-col">
          {navFor(!!user).map((item, i) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <motion.li
                key={item.href}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.04 * i }}
                className="border-b border-ink-900/5 last:border-0"
              >
                <Link
                  href={item.href}
                  className={cn(
                    "flex items-center justify-between py-4 text-base font-medium",
                    active ? "text-maroon-800" : "text-ink-900",
                  )}
                >
                  <span>{item.label}</span>
                  <IconArrowRight
                    className={cn(
                      "transition-transform",
                      active ? "translate-x-1 text-maroon-800" : "text-ink-400",
                    )}
                  />
                </Link>
              </motion.li>
            );
          })}
        </ul>
        <MobileAccount user={user} pathname={pathname} />
      </div>
    </motion.div>
  );
}

/**
 * The account part of the phone menu. The desktop menu sits in the bar,
 * which a phone hides — without this a customer on a phone had no way to
 * Manage profile or Log out at all.
 */
function MobileAccount({ user, pathname }: { user: SiteUser | null | undefined; pathname: string }) {
  if (user === undefined) return null;
  if (!user) {
    const next = authNext(pathname);
    // The button for the page you're on goes (client, 9 November 2026).
    const showLogin = pathname !== "/login";
    const showSignup = pathname !== "/register";
    return (
      <div className={cn("mt-4 grid gap-2", showLogin && showSignup ? "grid-cols-2" : "grid-cols-1")}>
        {showLogin ? (
          <Link href={`/login${next}`} className="rounded-full border border-cocoa-700/15 bg-bone-50 px-4 py-2.5 text-center text-sm font-medium text-ink-900">
            Log in
          </Link>
        ) : null}
        {showSignup ? (
          <Link href={`/register${next}`} className="rounded-full bg-maroon-800 px-4 py-2.5 text-center text-sm font-medium text-cream-50">
            Sign up
          </Link>
        ) : null}
      </div>
    );
  }
  if (user.role !== "client") return null;
  return (
    <div className="mt-4 rounded-3xl border border-cocoa-700/10 bg-bone-50 p-2">
      {/* Who is signed in; Manage profile and Log out are the menu (client,
          11 October 2026 — no "View my profile"). */}
      <div className="flex items-center gap-3 rounded-2xl px-3 py-2.5">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-maroon-100 font-display text-xs text-maroon-800">
          {initials(user.name ?? user.email)}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium text-ink-900">{user.name ?? user.email.split("@")[0]}</span>
          <span className="block truncate text-xs text-ink-400">{user.email}</span>
        </span>
      </div>
      <Link href="/dashboard/manage-profile" className="block rounded-2xl px-3 py-2.5 text-sm text-ink-900">
        Manage profile
      </Link>
      <form action="/api/auth/signout" method="post">
        <button type="submit" className="block w-full rounded-2xl px-3 py-2.5 text-left text-sm font-medium text-maroon-800">
          Log out
        </button>
      </form>
    </div>
  );
}
