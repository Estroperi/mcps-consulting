import type { Metadata } from "next";
import Link from "next/link";
import { adminActivity, type Activity } from "@/lib/admin/activity";
import { Reveal } from "@/components/ui/Reveal";
import {
  IconArrowUpRight,
  IconBell,
  IconBookOpen,
  IconCalendar,
  IconChat,
  IconHeart,
  IconMail,
  IconSparkle,
  IconUsers,
  IconClose,
} from "@/components/icons/Icon";
import { cn } from "@/lib/utils";
import { formatManila } from "@/lib/time/manila";

export const metadata: Metadata = { title: "Consultant · Notifications" };
export const dynamic = "force-dynamic";

/**
 * "See all" from the bell. Everything the bell shows — new accounts,
 * newsletter subscriptions, event registrations, booking requests, course
 * enrolments, inquiries and feedback on posts — further back than the
 * dropdown has room for.
 *
 * This page used to list the notices sent *to* customers (confirmations,
 * payment receipts). Those are the customer's, on their own dashboard;
 * what the admin needs is what customers did.
 */

const KIND: Record<Activity["kind"], { label: string; icon: typeof IconBell; tone: string }> = {
  signed_up: { label: "New account", icon: IconSparkle, tone: "bg-gold-500/20 text-cocoa-900" },
  account_deleted: { label: "Account deleted", icon: IconClose, tone: "bg-bone-100 text-ink-400" },
  subscribed: { label: "Newsletter", icon: IconMail, tone: "bg-maroon-50 text-maroon-800" },
  event_registered: { label: "Event registration", icon: IconUsers, tone: "bg-gold-500/20 text-cocoa-900" },
  booking_requested: { label: "Booking request", icon: IconCalendar, tone: "bg-bone-100 text-cocoa-700" },
  enrolled: { label: "Enrollment", icon: IconBookOpen, tone: "bg-maroon-100 text-maroon-800" },
  inquiry: { label: "Inquiry", icon: IconChat, tone: "bg-maroon-50 text-maroon-800" },
  commented: { label: "Post feedback", icon: IconHeart, tone: "bg-bone-100 text-cocoa-700" },
};

function initials(s: string): string {
  return (
    s
      .split(/[\s.@_-]+/)
      .map((p) => p[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || "?"
  );
}

export default async function AdminNotificationsPage() {
  const list = await adminActivity(120);

  return (
    <>
      <Reveal>
        <header className="mb-8">
          <p className="font-script text-3xl text-maroon-700/80 -rotate-2">
            recent activity,
          </p>
          <h1 className="mt-1 font-display text-display-md text-ink-900">
            Notifications.
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-ink-400">
            Who made an account, subscribed, registered, asked for an
            appointment, enrolled, sent an inquiry or left feedback — newest
            first. The bell in the top bar shows the latest of these and marks
            what you haven&rsquo;t opened.
          </p>
        </header>
      </Reveal>

      {list.length === 0 ? (
        <Reveal>
          <div className="rounded-3xl border-2 border-dashed border-maroon-700/20 bg-bone-50/60 p-10 text-center">
            <IconBell className="mx-auto h-6 w-6 text-maroon-700/50" />
            <p className="mt-3 font-script text-2xl text-maroon-700/80 -rotate-2">all quiet</p>
            <p className="mt-2 text-sm text-ink-400">
              Nothing yet. The first account, subscription, registration,
              booking, enrolment, inquiry or feedback will show here.
            </p>
          </div>
        </Reveal>
      ) : (
        <ul className="space-y-3">
          {list.map((a) => {
            const k = KIND[a.kind] ?? { label: "Activity", icon: IconBell, tone: "bg-bone-100 text-cocoa-700" };
            const Icon = k.icon;
            return (
              <li key={a.id}>
                <Link
                  href={a.href}
                  className="card group flex items-start gap-4 p-5 transition hover:shadow-soft"
                >
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-maroon-100 font-display text-sm text-maroon-800">
                    {initials(a.name)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-ink-700">
                      <span className="font-semibold text-ink-900">{a.name}</span> {a.text}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[0.6rem] font-bold uppercase tracking-[0.18em]",
                          k.tone,
                        )}
                      >
                        <Icon className="h-3 w-3" />
                        {k.label}
                      </span>
                      <span className="text-[0.65rem] uppercase tracking-[0.22em] text-ink-400">
                        {a.meta ? `${a.meta} · ` : ""}
                        {formatManila(a.at, {
                          month: "short",
                          day: "numeric",
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                  </div>
                  <IconArrowUpRight className="mt-1 h-4 w-4 shrink-0 text-maroon-800 opacity-0 transition group-hover:opacity-100" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
