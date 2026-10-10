import Link from "next/link";
import { cn } from "@/lib/utils";
import {
  IconBookOpen,
  IconBriefcase,
  IconCalendar,
  IconUsers,
  IconShield,
} from "@/components/icons/Icon";

export type ProfileSection = "appointments" | "courses" | "events" | "project" | "manage";

const ITEMS: { id: ProfileSection; label: string; href: string; icon: typeof IconCalendar }[] = [
  { id: "appointments", label: "Bookings", href: "/dashboard/appointments", icon: IconCalendar },
  { id: "courses", label: "Learning Hub", href: "/dashboard/courses", icon: IconBookOpen },
  { id: "events", label: "Events", href: "/dashboard/events", icon: IconUsers },
  { id: "project", label: "Project and Billing", href: "/dashboard/project", icon: IconBriefcase },
  { id: "manage", label: "Manage Profile", href: "/dashboard/manage-profile", icon: IconShield },
];

/**
 * The menu down the side of My profile. On a phone it lies across the top
 * and scrolls sideways. Counts on Bookings and on Project and Billing are
 * the two things people come back to check: did they approve my slot, and
 * how much do I still owe.
 */
export function ProfileNav({
  active,
  pendingAppointments = 0,
  openInvoices = 0,
}: {
  active: ProfileSection;
  pendingAppointments?: number;
  openInvoices?: number;
}) {
  const badge: Partial<Record<ProfileSection, number>> = {
    appointments: pendingAppointments,
    project: openInvoices,
  };
  return (
    <nav aria-label="My profile" className="lg:sticky lg:top-28 lg:self-start">
      <ul className="flex gap-1.5 overflow-x-auto rounded-3xl border border-cocoa-700/10 bg-bone-50 p-2 shadow-soft lg:flex-col lg:overflow-visible">
        {ITEMS.map((item) => {
          const on = item.id === active;
          const Icon = item.icon;
          const n = badge[item.id] ?? 0;
          return (
            <li key={item.id} className="shrink-0">
              <Link
                href={item.href}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-sm font-medium transition",
                  on ? "bg-maroon-800 text-cream-50 shadow-soft" : "text-maroon-800 hover:bg-maroon-50",
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="whitespace-nowrap">{item.label}</span>
                {n > 0 ? (
                  <span
                    className={cn(
                      "ml-auto rounded-full px-1.5 py-0.5 text-[0.6rem] font-bold tabular-nums",
                      on ? "bg-cream-50/20 text-cream-50" : "bg-gold-500/25 text-cocoa-900",
                    )}
                  >
                    {n}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
