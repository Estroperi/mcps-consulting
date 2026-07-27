"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import {
  IconSparkle,
  IconBriefcase,
  IconLightning,
  IconShield,
  IconArrowRight,
  IconLogomark,
  IconClock,
  IconMail,
} from "@/components/icons/Icon";

type NavItem = {
  label: string;
  href: string;
  hint: string;
  icon: typeof IconSparkle;
  exact?: boolean;
  /** Renders a count pill next to the label. */
  badge?: number;
};

export type FinanceCounts = {
  transactions: number;
  receipts: number;
  leads: number;
};

function buildItems(counts: FinanceCounts): NavItem[] {
  return [
    {
      label: "Transactions",
      href: "/finance/transactions",
      hint: "The full ledger",
      icon: IconLightning,
      badge: counts.transactions,
    },
    {
      label: "Receipts",
      href: "/finance/receipts",
      hint: "Issued, by date",
      icon: IconMail,
      badge: counts.receipts,
    },
    {
      label: "Project Leads",
      href: "/finance/project-leads",
      hint: "Contracts & engagements",
      icon: IconBriefcase,
      badge: counts.leads,
    },
    {
      label: "Activity Log",
      href: "/finance/activity",
      hint: "Who did what, when",
      icon: IconClock,
    },
    {
      label: "Reports",
      href: "/finance/reports",
      hint: "Monthly statements",
      icon: IconShield,
    },
  ];
}

function isActive(item: NavItem, pathname: string): boolean {
  return item.exact
    ? pathname === item.href
    : pathname === item.href || pathname.startsWith(`${item.href}/`);
}

/**
 * Desktop rail. Mirrors the admin sidebar's shape so staff moving
 * between the two consoles don't have to relearn the furniture — the
 * accent shifts from maroon to cocoa/gold so it's obvious at a glance
 * which console you're standing in.
 */
export function FinanceSidebar({
  counts,
  user,
  isAdmin,
}: {
  counts: FinanceCounts;
  user: { name?: string; email: string; role: string };
  isAdmin: boolean;
}) {
  const pathname = usePathname() ?? "";
  const items = buildItems(counts);

  return (
    <aside className="hidden lg:block">
      <div className="sticky top-24 flex h-[calc(100vh-7rem)] w-64 flex-col rounded-3xl border border-cocoa-700/10 bg-bone-50 p-5 shadow-soft">
        <Link href="/finance" className="mb-6 inline-flex items-center gap-2.5 px-2">
          <IconLogomark className="h-9 w-9" />
          <div className="leading-none">
            <span className="block font-display text-lg font-semibold text-ink-900">
              MCPS Finance
            </span>
            <span className="block text-[0.6rem] uppercase tracking-[0.22em] text-cocoa-600">
              Accounting console
            </span>
          </div>
        </Link>

        <nav className="flex-1 space-y-1 overflow-y-auto pr-1">
          {items.map((item) => {
            const active = isActive(item, pathname);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "group relative flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "text-cream-50"
                    : "text-ink-900 hover:bg-bone-100 hover:text-cocoa-700",
                )}
              >
                {active ? (
                  <motion.span
                    layoutId="finance-pill"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    className="absolute inset-0 -z-10 rounded-2xl bg-gradient-to-r from-cocoa-700 to-maroon-800"
                  />
                ) : null}
                <Icon className="h-4 w-4 shrink-0" />
                <span className="min-w-0 flex-1 truncate">
                  {item.label}
                  <span
                    className={cn(
                      "block truncate text-[0.6rem] font-normal uppercase tracking-[0.16em]",
                      active ? "text-cream-50/70" : "text-ink-400",
                    )}
                  >
                    {item.hint}
                  </span>
                </span>
                {item.badge ? (
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-2 py-0.5 text-[0.6rem] font-bold tabular-nums",
                      active
                        ? "bg-cream-50/20 text-cream-50"
                        : "bg-bone-100 text-ink-400",
                    )}
                  >
                    {item.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="mt-5 space-y-2 border-t border-cocoa-700/10 pt-4">
          <div className="px-3">
            <p className="text-[0.6rem] font-semibold uppercase tracking-[0.22em] text-ink-400">
              Signed in as
            </p>
            <p className="truncate text-sm text-ink-900">
              {user.name ?? user.email}
            </p>
            <p className="mt-0.5 inline-block rounded-full bg-cocoa-700/10 px-2 py-0.5 text-[0.55rem] font-bold uppercase tracking-[0.18em] text-cocoa-700">
              {user.role}
            </p>
          </div>
          {isAdmin ? (
            <Link
              href="/admin"
              className="flex items-center gap-1 rounded-2xl border border-cocoa-700/10 px-3 py-2 text-xs uppercase tracking-[0.2em] text-ink-400 transition hover:text-maroon-800"
            >
              <IconArrowRight className="h-3.5 w-3.5 rotate-180" />
              Admin console
            </Link>
          ) : null}
          <Link
            href="/"
            className="flex items-center gap-1 rounded-2xl border border-cocoa-700/10 px-3 py-2 text-xs uppercase tracking-[0.2em] text-ink-400 transition hover:text-maroon-800"
          >
            <IconArrowRight className="h-3.5 w-3.5 rotate-180" />
            Public site
          </Link>
        </div>
      </div>
    </aside>
  );
}

/** Horizontal tab strip shown below `lg`, where the rail is hidden. */
export function FinanceMobileNav({ counts }: { counts: FinanceCounts }) {
  const pathname = usePathname() ?? "";
  const items = buildItems(counts);

  return (
    <nav
      aria-label="Finance sections"
      className="mb-6 flex gap-1.5 overflow-x-auto rounded-3xl border border-cocoa-700/10 bg-bone-50 p-2 shadow-soft lg:hidden"
    >
      {items.map((item) => {
        const active = isActive(item, pathname);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "inline-flex shrink-0 items-center gap-2 rounded-2xl px-3.5 py-2 text-xs font-medium transition",
              active
                ? "bg-gradient-to-r from-cocoa-700 to-maroon-800 text-cream-50 shadow-soft"
                : "text-ink-900 hover:bg-bone-100",
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            {item.label}
            {item.badge ? (
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[0.55rem] font-bold tabular-nums",
                  active ? "bg-cream-50/20" : "bg-bone-100 text-ink-400",
                )}
              >
                {item.badge}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
