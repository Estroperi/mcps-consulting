"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import {
  IconCalendar,
  IconUsers,
  IconBookOpen,
  IconChat,
  IconBriefcase,
  IconMail,
  IconSparkle,
  IconArrowRight,
  IconLogomark,
  IconShield,
} from "@/components/icons/Icon";

const adminNav = [
  { label: "Overview", href: "/admin", icon: IconSparkle, exact: true },
  { label: "Bookings", href: "/admin/bookings", icon: IconCalendar },
  { label: "Project Leads", href: "/admin/project-leads", icon: IconBriefcase },
  { label: "Events", href: "/admin/events", icon: IconUsers },
  { label: "Subscribers", href: "/admin/subscribers", icon: IconMail },
  { label: "Inquiries", href: "/admin/contacts", icon: IconChat },
  { label: "Notifications", href: "/admin/notifications", icon: IconShield },
  { label: "Courses", href: "/admin/courses", icon: IconBookOpen },
];

export function AdminSidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden lg:block">
      <div className="sticky top-24 flex h-[calc(100vh-7rem)] w-64 flex-col rounded-3xl border border-cocoa-700/10 bg-bone-50 p-5 shadow-soft">
        <Link href="/admin" className="mb-6 inline-flex items-center gap-2.5 px-2">
          <IconLogomark className="h-9 w-9" />
          <div className="leading-none">
            <span className="block font-display text-lg font-semibold text-ink-900">
              MCPS Admin
            </span>
            <span className="block text-[0.6rem] uppercase tracking-[0.22em] text-maroon-800">
              Operations console
            </span>
          </div>
        </Link>

        <nav className="flex-1 space-y-1">
          {adminNav.map((item) => {
            const active = item.exact
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "relative flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "text-cream-50"
                    : "text-ink-900 hover:bg-maroon-50 hover:text-maroon-800",
                )}
              >
                {active ? (
                  <motion.span
                    layoutId="admin-pill"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    className="absolute inset-0 -z-10 rounded-2xl bg-maroon-800"
                  />
                ) : null}
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <Link
          href="/"
          className="mt-6 inline-flex items-center gap-1 rounded-2xl border border-cocoa-700/10 px-3 py-2.5 text-xs uppercase tracking-[0.22em] text-ink-400 transition hover:text-maroon-800"
        >
          <IconArrowRight className="h-3.5 w-3.5 rotate-180" />
          Back to public site
        </Link>
      </div>
    </aside>
  );
}
