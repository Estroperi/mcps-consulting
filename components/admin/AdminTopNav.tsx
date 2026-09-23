"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  IconMail,
  IconCalendar,
  IconBookOpen,
  IconBriefcase,
  IconPlus,
} from "@/components/icons/Icon";

/**
 * Content-authoring quick bar that sits above every admin page.
 * Mirrors the "compose" surface of tools like Outlook / Notion — the
 * admin reaches the four things they post most without going through
 * the pages in the header.
 */
const tools = [
  {
    label: "Write newsletter",
    href: "/admin/newsletter/new",
    icon: IconMail,
    activeMatch: "/admin/newsletter/new",
    accent: "from-maroon-700 to-maroon-800",
  },
  {
    label: "Post event",
    href: "/admin/events/new",
    icon: IconCalendar,
    activeMatch: "/admin/events/new",
    accent: "from-gold-500 to-maroon-700",
  },
  {
    label: "Manage courses",
    href: "/admin/courses",
    icon: IconBookOpen,
    activeMatch: "/admin/courses",
    accent: "from-maroon-800 to-cocoa-700",
  },
  {
    label: "Project Documentation",
    href: "/admin/project-leads",
    icon: IconBriefcase,
    activeMatch: "/admin/project-leads",
    accent: "from-cocoa-700 to-maroon-800",
  },
] as const;

export function AdminTopNav() {
  const pathname = usePathname() ?? "";
  return (
    <nav
      aria-label="Content authoring"
      // w-fit: as wide as its buttons and no wider — a full-width bar
      // was mostly empty space.
      className="mb-8 w-fit max-w-full rounded-3xl border border-cocoa-700/10 bg-bone-50 p-2.5 shadow-soft"
    >
      <div className="flex flex-wrap items-center gap-1.5 xl:gap-2">
        {/* No "Public site" button any more: an admin works in the console
            only. Page navigation lives in the header; this row is just the
            shortcuts for making things. */}
        <span className="shrink-0 px-2 text-[0.6rem] font-semibold uppercase tracking-[0.22em] text-ink-400">
          Compose
        </span>
        <div className="h-6 w-px shrink-0 bg-cocoa-700/10" />
        {tools.map((t) => {
          const active = pathname.startsWith(t.activeMatch);
          const Icon = t.icon;
          return (
            <Link
              key={t.href}
              href={t.href}
              className={cn(
                "group inline-flex shrink-0 items-center gap-2 rounded-2xl px-3 py-2 text-xs font-medium transition-all lg:text-sm lg:px-4",
                active
                  ? `bg-gradient-to-r ${t.accent} text-cream-50 shadow-soft`
                  : "text-ink-900 hover:bg-bone-100",
              )}
            >
              <Icon className="h-4 w-4" />
              <span className="truncate">{t.label}</span>
              <IconPlus
                className={cn(
                  "h-3.5 w-3.5 shrink-0 transition-transform",
                  active ? "rotate-90 opacity-90" : "opacity-50 group-hover:opacity-100",
                )}
              />
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
