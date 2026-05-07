"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import type { AuthChangeEvent, Session } from "@supabase/supabase-js";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import { IconChevronDown, IconArrowRight, IconChat } from "@/components/icons/Icon";

/**
 * Right-side header auth widget.
 * - Signed out → "Sign in" link + "Book a call" button.
 * - Signed in  → avatar dropdown with Dashboard / Sign out.
 *
 * Renders the signed-out version while loading so the header doesn't flicker
 * the wrong state on first paint.
 */
export function AuthMenu() {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = getBrowserSupabase();

  const [user, setUser] = React.useState<{
    email: string;
    name?: string;
  } | null>(null);
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    if (!supabase) return;
    let mounted = true;

    (async () => {
      const { data } = await supabase.auth.getUser();
      if (!mounted) return;
      const u = data.user;
      if (u?.email) {
        setUser({ email: u.email, name: u.user_metadata?.full_name as string | undefined });
      } else {
        setUser(null);
      }
    })();

    const { data: sub } = supabase.auth.onAuthStateChange(
      (_event: AuthChangeEvent, session: Session | null) => {
        if (!mounted) return;
        const u = session?.user;
        if (u?.email) {
          setUser({ email: u.email, name: u.user_metadata?.full_name as string | undefined });
        } else {
          setUser(null);
        }
      },
    );
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [supabase]);

  // Close menu on route change.
  React.useEffect(() => setOpen(false), [pathname]);

  if (user) {
    return (
      <div className="hidden items-center gap-2 lg:flex">
        <Link href="/schedule" className="btn-primary">
          <IconChat className="text-base" />
          Book a call
        </Link>

        <div className="relative">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-haspopup="menu"
            aria-expanded={open}
            className="flex items-center gap-2 rounded-full border border-ink-900/10 bg-white px-2 py-1.5 text-sm transition hover:border-maroon-700/40"
          >
            <span className="grid h-7 w-7 place-items-center rounded-full bg-gradient-brand font-display text-xs text-cream-50">
              {initials(user.name ?? user.email)}
            </span>
            <span className="max-w-[8rem] truncate text-ink-900">
              {user.name ?? user.email.split("@")[0]}
            </span>
            <IconChevronDown
              className={`h-4 w-4 text-ink-400 transition-transform ${open ? "rotate-180" : ""}`}
            />
          </button>

          <AnimatePresence>
            {open ? (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4, scale: 0.97 }}
                transition={{ duration: 0.18 }}
                className="absolute right-0 top-12 w-56 overflow-hidden rounded-2xl border border-ink-900/8 bg-blush-50 shadow-warm-glow"
                role="menu"
              >
                <div className="border-b border-ink-900/5 px-4 py-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-400">
                    Signed in as
                  </p>
                  <p className="truncate text-sm text-ink-900">{user.email}</p>
                </div>
                <div className="p-1.5">
                  <MenuItem href="/dashboard">Your dashboard</MenuItem>
                  <MenuItem href="/schedule">Book a session</MenuItem>
                  <MenuItem href="/learning-hub">Learning Hub</MenuItem>
                </div>
                <form action="/api/auth/signout" method="post" className="border-t border-ink-900/5 p-1.5">
                  <button
                    type="submit"
                    onClick={() => router.refresh()}
                    className="block w-full rounded-xl px-3 py-2 text-left text-sm text-maroon-800 hover:bg-maroon-50"
                  >
                    Sign out
                  </button>
                </form>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      </div>
    );
  }

  // Signed-out (and "still loading" fallback).
  return (
    <div className="hidden items-center gap-2 lg:flex">
      <Link
        href="/login"
        className="rounded-full px-4 py-2 text-sm font-medium text-ink-900 underline-grow"
      >
        Sign in
      </Link>
      <Link href="/schedule" className="btn-primary">
        <IconChat className="text-base" />
        Book a call
      </Link>
    </div>
  );
}

function MenuItem({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      role="menuitem"
      className="group flex items-center justify-between rounded-xl px-3 py-2 text-sm text-ink-900 transition hover:bg-maroon-50 hover:text-maroon-800"
    >
      <span>{children}</span>
      <IconArrowRight className="h-4 w-4 -translate-x-1 opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" />
    </Link>
  );
}

function initials(s: string): string {
  return s
    .split(/\s+|@/)
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}
