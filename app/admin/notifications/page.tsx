import type { Metadata } from "next";
import Link from "next/link";
import { Notifications } from "@/lib/db/store";
import { Reveal } from "@/components/ui/Reveal";
import {
  IconArrowUpRight,
  IconBriefcase,
  IconChevronLeft,
} from "@/components/icons/Icon";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Admin · Notifications" };
export const dynamic = "force-dynamic";

const KIND_LABEL: Record<string, string> = {
  booking_confirmed: "Booking confirmed",
  booking_rejected: "Booking rejected",
  booking_rescheduled: "Booking rescheduled",
  booking_reminder: "Booking reminder",
  session_link_ready: "Meeting link sent",
  event_registered: "Event registration",
  event_reminder: "Event reminder",
  contract_shared: "Contract shared",
  payment_due: "Payment due",
  payment_received: "Payment received",
  general: "Note",
};

const KIND_TONE: Record<string, string> = {
  booking_confirmed: "bg-maroon-50 text-maroon-800",
  booking_rejected: "bg-cocoa-900 text-cream-50",
  booking_rescheduled: "bg-gold-500/15 text-cocoa-900",
  booking_reminder: "bg-bone-100 text-cocoa-700",
  session_link_ready: "bg-maroon-100 text-maroon-800",
  event_registered: "bg-gold-500/20 text-cocoa-900",
  event_reminder: "bg-gold-500/15 text-cocoa-900",
  contract_shared: "bg-bone-100 text-cocoa-700",
  payment_due: "bg-gold-500/15 text-cocoa-900",
  payment_received: "bg-maroon-50 text-maroon-800",
  general: "bg-bone-100 text-cocoa-700",
};

export default async function AdminNotificationsPage() {
  const list = await Notifications.listAll(200);

  return (
    <>
      <Reveal>
        <Link
          href="/admin"
          className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.22em] text-maroon-800 transition hover:text-maroon-700"
        >
          <IconChevronLeft className="h-4 w-4" />
          Back to admin console
        </Link>
        <header className="mb-8 mt-6">
          <p className="font-script text-3xl text-maroon-700/80 -rotate-2">
            recent activity,
          </p>
          <h1 className="mt-1 font-display text-display-md text-ink-900">
            Notifications.
          </h1>
          <p className="mt-2 text-sm text-ink-400">
            Every booking confirmation, rejection, and event registration
            generates an entry here. {list.length.toLocaleString()} total this
            session.
          </p>
        </header>
      </Reveal>

      {list.length === 0 ? (
        <Reveal>
          <div className="rounded-3xl border-2 border-dashed border-maroon-700/20 bg-bone-50/60 p-10 text-center">
            <IconBriefcase className="mx-auto h-6 w-6 text-maroon-700/50" />
            <p className="mt-3 font-script text-2xl text-maroon-700/80 -rotate-2">
              all quiet
            </p>
            <p className="mt-2 text-sm text-ink-400">
              No notifications fired yet. Confirm a booking from the bookings
              page and one will land here.
            </p>
          </div>
        </Reveal>
      ) : (
        <ul className="space-y-3">
          {list.map((n) => (
            <Reveal key={n.id}>
              <li className="card flex items-start justify-between gap-4 p-5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-[0.6rem] font-bold uppercase tracking-[0.18em]",
                        KIND_TONE[n.kind] ?? "bg-bone-100 text-cocoa-700",
                      )}
                    >
                      {KIND_LABEL[n.kind] ?? n.kind}
                    </span>
                    <span className="text-[0.65rem] uppercase tracking-[0.22em] text-ink-400">
                      {new Date(n.created_at).toLocaleString("en-US", {
                        month: "short",
                        day: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                  <p className="mt-2 font-medium text-ink-900">{n.title}</p>
                  {n.body ? (
                    <p className="mt-0.5 text-sm text-ink-400">{n.body}</p>
                  ) : null}
                  {n.email ? (
                    <p className="mt-2 text-xs text-ink-400">to {n.email}</p>
                  ) : null}
                </div>
                {n.href ? (
                  <Link
                    href={n.href}
                    className="inline-flex shrink-0 items-center gap-1 text-xs font-medium uppercase tracking-[0.22em] text-maroon-800"
                  >
                    Open
                    <IconArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                ) : null}
              </li>
            </Reveal>
          ))}
        </ul>
      )}
    </>
  );
}
