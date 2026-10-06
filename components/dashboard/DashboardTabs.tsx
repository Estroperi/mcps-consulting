"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import {
  IconTarget,
  IconCalendar,
  IconBookOpen,
  IconUsers,
  IconBriefcase,
} from "@/components/icons/Icon";

/**
 * Track-your-progress lives across five views of My profile — the
 * overview, appointments, the Learning Hub, events, and the engagement
 * with its billing —
 * so there has to be something that carries you between them. Counts sit
 * on the tabs because the two things people come back to check are "did
 * they approve my slot?" and "how much do I still owe?".
 */

type Tab = {
  label: string;
  href: string;
  icon: typeof IconTarget;
  badge?: number;
  /** Draws the badge in gold — something is waiting on someone. */
  attention?: boolean;
};

export function DashboardTabs({
  pendingAppointments = 0,
  openInvoices = 0,
}: {
  pendingAppointments?: number;
  openInvoices?: number;
}) {
  const pathname = usePathname() ?? "";

  const tabs: Tab[] = [
    { label: "Overview", href: "/dashboard", icon: IconTarget },
    {
      label: "Appointments",
      href: "/dashboard/appointments",
      icon: IconCalendar,
      badge: pendingAppointments || undefined,
      attention: pendingAppointments > 0,
    },
    // The Learning Hub lives here since the client's list of 7 October
    // 2026 took it out of the site's top navigation.
    { label: "Learning Hub", href: "/dashboard/courses", icon: IconBookOpen },
    { label: "Events", href: "/dashboard/events", icon: IconUsers },
    {
      // The project documentation and the billing for it, together — the
      // client's call, since both are about the same engagement.
      label: "Project and Billing",
      href: "/dashboard/project",
      icon: IconBriefcase,
      badge: openInvoices || undefined,
      attention: openInvoices > 0,
    },
  ];

  return (
    <nav
      aria-label="Dashboard sections"
      className="mb-10 flex gap-1.5 overflow-x-auto rounded-3xl border border-cocoa-700/10 bg-bone-50 p-2 shadow-soft"
    >
      {tabs.map((tab) => {
        const active =
          tab.href === "/dashboard"
            ? pathname === "/dashboard"
            : pathname.startsWith(tab.href);
        const Icon = tab.icon;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              // isolate: the maroon pill sits at -z-10 so the label stays
              // on top of it. Without its own stacking context the pill
              // dropped behind the bar's background, leaving cream text on
              // a cream bar — the selected tab simply vanished.
              "relative isolate inline-flex shrink-0 items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-medium transition-colors",
              active ? "text-cream-50" : "text-ink-900 hover:bg-bone-100 hover:text-maroon-800",
            )}
          >
            {active ? (
              <motion.span
                layoutId="dashboard-tab"
                transition={{ type: "spring", stiffness: 380, damping: 30 }}
                className="absolute inset-0 -z-10 rounded-2xl bg-gradient-to-r from-maroon-800 to-maroon-700"
              />
            ) : null}
            <Icon className="h-4 w-4" />
            {tab.label}
            {tab.badge ? (
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[0.58rem] font-bold tabular-nums",
                  active
                    ? "bg-cream-50/20 text-cream-50"
                    : tab.attention
                      ? "bg-gold-500/25 text-cocoa-900"
                      : "bg-bone-100 text-ink-400",
                )}
              >
                {tab.badge}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
