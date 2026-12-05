"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import {
  IconLogomark,
  IconMenu,
  IconClose,
  IconChevronDown,
  IconArrowRight,
} from "@/components/icons/Icon";
import { AdminBell } from "@/components/admin/AdminBell";

/**
 * The admin's whole navigation, in the bar across the top.
 *
 * Signing in as admin used to land on the public website with the
 * console one menu away. The client asked for the reverse: an admin sees
 * the console and nothing else. So the bar that carries Home, About,
 * Services… for a customer carries the console's own pages for an admin,
 * in the order they asked for — Overview, then Analytics, then the
 * content (Newsletter, Events, Courses), then the work (Bookings,
 * Inquiries, Project Leads).
 *
 * What left: the sidebar (its pages are all here), Notifications as a
 * page in the list (it is the bell now), Subscribers (folded into
 * Newsletter), and every way back to the public site — including
 * "Admin console" in the profile menu. Since 7 October 2026 that menu
 * holds Manage profile, Manage user accounts and Log out (see menuFor).
 */

export type ConsoleLink = { label: string; href: string; exact?: boolean };

export const ADMIN_NAV: ConsoleLink[] = [
  { label: "Overview", href: "/admin", exact: true },
  { label: "Analytics", href: "/admin/analytics" },
  { label: "Newsletter", href: "/admin/newsletter" },
  { label: "Events", href: "/admin/events" },
  { label: "Courses", href: "/admin/courses" },
  { label: "Bookings", href: "/admin/bookings" },
  { label: "Inquiries", href: "/admin/contacts" },
  { label: "Project Documentation", href: "/admin/project-leads" },
];

function isActive(pathname: string, item: ConsoleLink) {
  return item.exact
    ? pathname === item.href
    : pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function AdminHeader({
  user,
}: {
  user: { name?: string; email: string; role: string };
}) {
  return (
    <ConsoleHeader
      user={user}
      nav={ADMIN_NAV}
      home="/admin"
      label="MCPS consultant console"
      bell={<AdminBell />}
    />
  );
}

/**
 * The bar itself, shared by the admin and accountant consoles: logo,
 * the console's pages as the pill nav, and on the right an optional bell
 * and the profile menu. Neither console links back to the public site.
 */
export function ConsoleHeader({
  user,
  nav,
  home,
  label,
  bell,
}: {
  user: { name?: string; email: string; role: string };
  nav: ConsoleLink[];
  home: string;
  label: string;
  bell?: React.ReactNode;
}) {
  const pathname = usePathname() ?? "";
  const [scrolled, setScrolled] = React.useState(false);
  const [sheet, setSheet] = React.useState(false);

  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  React.useEffect(() => setSheet(false), [pathname]);

  // Signing in through Supabase happens in the browser, so nothing on the
  // server has left the role hint yet. Asking who we are sets it, and from
  // then on middleware.ts keeps the public pages out of reach.
  React.useEffect(() => {
    void fetch("/api/auth/me", { cache: "no-store" }).catch(() => {});
  }, []);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-all duration-300 print:hidden",
        scrolled
          ? "border-b border-ink-900/5 bg-cream-50/85 shadow-soft backdrop-blur-xl"
          : "bg-cream-50/90 backdrop-blur-md",
      )}
    >
      <div className="container-console flex h-20 items-center justify-between gap-3 md:h-24">
        <Link href={home} className="group flex shrink-0 items-center gap-2.5" aria-label={label}>
          <IconLogomark className="h-9 w-9 transition-transform group-hover:rotate-[-6deg]" />
          <div className="hidden leading-none min-[360px]:block">
            <span className="block font-display text-lg font-semibold tracking-tight text-ink-900">
              MCPS
            </span>
            <span className="block text-[0.7rem] uppercase tracking-[0.1em] text-maroon-800">
              Consulting
            </span>
          </div>
        </Link>

        <DesktopNav pathname={pathname} nav={nav} />

        <div className="flex items-center gap-1 sm:gap-2">
          {bell}
          <ProfileMenu user={user} />
          <button
            type="button"
            aria-label={sheet ? "Close menu" : "Open menu"}
            aria-expanded={sheet}
            onClick={() => setSheet((v) => !v)}
            className="-mr-2 rounded-full p-2 text-ink-900 xl:hidden"
          >
            {sheet ? <IconClose className="h-6 w-6" /> : <IconMenu className="h-6 w-6" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {sheet ? (
          <motion.nav
            aria-label={label}
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="xl:hidden"
          >
            <ul className="border-b border-ink-900/10 bg-cream-50/95 px-6 pb-6 pt-2 shadow-soft backdrop-blur-xl">
              {nav.map((item) => {
                const active = isActive(pathname, item);
                return (
                  <li key={item.href} className="border-b border-ink-900/5 last:border-0">
                    <Link
                      href={item.href}
                      className={cn(
                        "flex items-center justify-between py-3.5 text-base font-medium",
                        active ? "text-maroon-800" : "text-ink-900",
                      )}
                    >
                      {item.label}
                      <IconArrowRight className={active ? "text-maroon-800" : "text-ink-400"} />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </motion.nav>
        ) : null}
      </AnimatePresence>
    </header>
  );
}

function DesktopNav({ pathname, nav }: { pathname: string; nav: ConsoleLink[] }) {
  const [hovered, setHovered] = React.useState<string | null>(null);
  return (
    <nav
      aria-label="Console"
      className="hidden items-center gap-0.5 rounded-full border border-ink-900/8 bg-blush-50/70 px-1.5 py-1.5 shadow-soft backdrop-blur-md xl:flex"
      onMouseLeave={() => setHovered(null)}
    >
      {nav.map((item) => {
        const active = isActive(pathname, item);
        const lit = hovered === item.href || (!hovered && active);
        return (
          <Link
            key={item.href}
            href={item.href}
            onMouseEnter={() => setHovered(item.href)}
            aria-current={active ? "page" : undefined}
            className="relative isolate whitespace-nowrap rounded-full px-2.5 py-2 text-sm font-medium min-[1400px]:px-3 2xl:px-4"
          >
            {lit ? (
              <motion.span
                layoutId="console-nav-pill"
                transition={{ type: "spring", stiffness: 380, damping: 30 }}
                className="absolute inset-0 -z-10 rounded-full bg-maroon-800"
              />
            ) : null}
            <span className={cn("transition-colors", lit ? "text-cream-50" : "text-ink-900")}>
              {item.label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * What the profile menu holds, by role — the client's list of 7 October
 * 2026. The admin: Manage profile (change password) and Manage user
 * accounts. The accountant: Manage profile (name, email, change
 * password). Log out under both.
 */
function menuFor(role: string): ConsoleLink[] {
  if (role === "admin" || role === "employee") {
    return [
      { label: "Manage profile", href: "/admin/manage-profile" },
      { label: "Manage user accounts", href: "/admin/accounts" },
    ];
  }
  // Payment methods: the GCash / Maya / bank QR codes clients pay into
  // (24 November 2026). Kept in this menu so the bar stays the client's
  // three pages.
  return [
    { label: "Manage profile", href: "/finance/manage-profile" },
    { label: "Payment methods", href: "/finance/payment-methods" },
  ];
}

function ProfileMenu({ user }: { user: { name?: string; email: string; role: string } }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const wrap = React.useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  React.useEffect(() => setOpen(false), [pathname]);
  React.useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const label = user.name ?? user.email.split("@")[0];
  const initials = label
    .split(/\s+|@/)
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div ref={wrap} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex items-center gap-2 rounded-full border border-cocoa-700/15 bg-bone-50 px-2 py-1.5 text-sm shadow-soft transition hover:border-maroon-700/40"
      >
        <span className="grid h-7 w-7 place-items-center rounded-full bg-gradient-brand font-display text-xs text-cream-50">
          {initials}
        </span>
        <span className="hidden max-w-[8rem] truncate text-ink-900 sm:inline xl:hidden 2xl:inline">{label}</span>
        <span className="hidden rounded-full bg-maroon-50 px-2 py-0.5 text-[0.7rem] font-bold uppercase tracking-[0.1em] text-maroon-800 sm:inline xl:hidden 2xl:inline">
          {user.role}
        </span>
        <IconChevronDown className={cn("h-4 w-4 text-ink-400 transition-transform", open && "rotate-180")} />
      </button>

      <AnimatePresence>
        {open ? (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.97 }}
            transition={{ duration: 0.18 }}
            className="absolute right-0 top-12 w-60 overflow-hidden rounded-2xl border border-cocoa-700/8 bg-bone-50 shadow-warm-glow"
          >
            <div className="border-b border-cocoa-700/5 px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-ink-400">
                Signed in as
              </p>
              <p className="truncate text-sm text-ink-900">{user.email}</p>
            </div>
            <div className="p-1.5">
              {menuFor(user.role).map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  role="menuitem"
                  className="group flex items-center justify-between rounded-xl px-3 py-2 text-sm text-ink-900 transition hover:bg-maroon-50 hover:text-maroon-800"
                >
                  {item.label}
                  <IconArrowRight className="h-4 w-4 -translate-x-1 opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" />
                </Link>
              ))}
            </div>
            <form action="/api/auth/signout" method="post" className="border-t border-cocoa-700/5 p-1.5">
              <button
                type="submit"
                role="menuitem"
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
  );
}
