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
  IconBell,
  IconLightning,
} from "@/components/icons/Icon";

type NavItem = {
  label: string;
  href: string;
  icon: typeof IconSparkle;
  exact?: boolean;
};

type NavSection = {
  /** Section eyebrow shown above the items. */
  title: string;
  items: NavItem[];
};

/**
 * Sidebar nav grouped into three semantic sections so the admin always
 * knows where they are: "what's happening now" (Overview, Analytics),
 * "the work" (engagements + audience), "the catalog" (publishable
 * content). Reads like a hierarchy instead of a flat list.
 */
const sections: NavSection[] = [
  {
    title: "Dashboard",
    items: [
      { label: "Overview", href: "/admin", icon: IconSparkle, exact: true },
      { label: "Analytics", href: "/admin/analytics", icon: IconShield },
    ],
  },
  {
    title: "Engagements",
    items: [
      { label: "Notifications", href: "/admin/notifications", icon: IconBell },
      { label: "Bookings", href: "/admin/bookings", icon: IconCalendar },
      { label: "Payments", href: "/admin/payments", icon: IconLightning },
      { label: "Finance console", href: "/finance", icon: IconShield },
      { label: "Project Leads", href: "/admin/project-leads", icon: IconBriefcase },
      { label: "Inquiries", href: "/admin/contacts", icon: IconChat },
    ],
  },
  {
    title: "Content",
    items: [
      { label: "Events", href: "/admin/events", icon: IconUsers },
      { label: "Courses", href: "/admin/courses", icon: IconBookOpen },
      { label: "Subscribers", href: "/admin/subscribers", icon: IconMail },
    ],
  },
];

export function AdminSidebar() {
  const pathname = usePathname() ?? "";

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

        <nav className="flex-1 space-y-5 overflow-y-auto pr-1">
          {sections.map((section, sIdx) => (
            <div key={section.title}>
              <p className="mb-2 px-3 text-[0.6rem] font-semibold uppercase tracking-[0.22em] text-ink-400">
                {section.title}
              </p>
              <ul className="space-y-1">
                {section.items.map((item) => {
                  const active = item.exact
                    ? pathname === item.href
                    : pathname === item.href || pathname.startsWith(`${item.href}/`);
                  const Icon = item.icon;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        className={cn(
                          "group relative flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium transition-colors",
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
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
              {sIdx < sections.length - 1 ? (
                <div className="mt-5 border-b border-cocoa-700/10" />
              ) : null}
            </div>
          ))}
        </nav>

        <Link
          href="/"
          className="mt-5 inline-flex items-center gap-1 rounded-2xl border border-cocoa-700/10 px-3 py-2.5 text-xs uppercase tracking-[0.22em] text-ink-400 transition hover:text-maroon-800"
        >
          <IconArrowRight className="h-3.5 w-3.5 rotate-180" />
          Back to public site
        </Link>
      </div>
    </aside>
  );
}
