import type { Metadata } from "next";
import Link from "next/link";
import {
  Bookings,
  ContactRequests,
  EventRegistrations,
  ProjectLeads,
  Settings,
  hasAiKey,
} from "@/lib/db/store";
import { AiLayerSwitch } from "@/components/admin/AiLayerSwitch";
import { allEvents } from "@/lib/events-live";
import { courses } from "@/data/courses";
import { adminActivity } from "@/lib/admin/activity";
import { Reveal, RevealStagger, RevealItem } from "@/components/ui/Reveal";
import {
  IconCalendar,
  IconUsers,
  IconMail,
  IconChat,
  IconArrowRight,
  IconStar,
  IconBriefcase,
} from "@/components/icons/Icon";
import { formatEventDate } from "@/data/events";
import { cn } from "@/lib/utils";
import { formatManila, manilaYmd } from "@/lib/time/manila";
import { meetingLabel } from "@/lib/meetings";
import { OverviewCalendar, type CalendarItem } from "@/components/admin/OverviewCalendar";
import { hasLapsed } from "@/lib/schedule/preferred";

export const metadata: Metadata = { title: "Consultant · Your performance" };

export default async function AdminOverviewPage() {
  const [allBookings, contacts, notifs, projectLeads, aiSettings] =
    await Promise.all([
      Bookings.listAll(),
      ContactRequests.list(),
      adminActivity(5),
      ProjectLeads.list(),
      Settings.get(),
    ]);

  const aiHasKey = hasAiKey();

  // Seeded and posted events alike.
  const catalog = await allEvents();
  const eventStats = await Promise.all(
    catalog.map(async (e) => ({
      event: e,
      live: await EventRegistrations.countForEvent(e.slug),
    })),
  );

  const upcomingBookings = allBookings
    .filter((b) => new Date(b.scheduled_at) >= new Date())
    .filter((b) => b.status === "confirmed" || b.status === "pending")
    .sort(
      (a, b) =>
        new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime(),
    )
    .slice(0, 5);

  // Expired requests (their date went by unanswered) aren't awaiting a reply.
  const pendingCount = allBookings.filter((b) => b.status === "pending" && !hasLapsed(b)).length;
  const completedCount = allBookings.filter((b) => b.status === "completed").length;
  // Not yet started, soonest first — the same rule upcomingEvents() in
  // data/events.ts applies, over the posted events too.
  const upcoming = catalog
    .filter((e) => e.status === "upcoming" && new Date(e.starts_at).getTime() > Date.now())
    .sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime());
  const activeLeads = projectLeads.filter((l) => l.status === "active").length;

  // Performance metrics — derived from current data
  const totalCourseRatings = courses.reduce((acc, c) => acc + c.ratingsCount, 0);
  const avgCourseRating =
    courses.reduce((acc, c) => acc + c.rating * c.ratingsCount, 0) /
    Math.max(totalCourseRatings, 1);
  const openInquiries = contacts.length;

  // One calendar for everything booked (Sya, 8 December 2026): project
  // sessions, approved consultations and webinars.
  const timeOf = (iso: string) => formatManila(iso, { hour: "numeric", minute: "2-digit" });
  const calendarItems: CalendarItem[] = [
    ...projectLeads.flatMap((l) =>
      l.meetings
        .filter((m) => m.scheduledAt)
        .map((m) => ({
          day: manilaYmd(m.scheduledAt!),
          time: timeOf(m.scheduledAt!),
          at: m.scheduledAt!,
          kind: "project" as const,
          title: `${meetingLabel(m)}${m.title ? ` · ${m.title}` : ""}`,
          sub: l.organization || l.customerName || l.title,
          href: `/admin/project-leads/${l.id}`,
        })),
    ),
    ...allBookings
      .filter((b) => b.status === "confirmed" || b.status === "completed")
      .map((b) => ({
        day: manilaYmd(b.scheduled_at),
        time: timeOf(b.scheduled_at),
        at: b.scheduled_at,
        kind: "consultation" as const,
        title: b.name,
        sub: b.organization || b.type,
        href: "/admin/bookings",
      })),
    ...catalog
      .filter((e) => e.status !== "cancelled")
      .map((e) => ({
        day: manilaYmd(e.starts_at),
        time: timeOf(e.starts_at),
        at: e.starts_at,
        kind: "webinar" as const,
        title: e.title,
        sub: e.location ?? "Webinar",
        href: `/admin/events/${e.slug}`,
      })),
  ];

  return (
    <>
      <Reveal>
        <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="mt-1 font-display text-display-md text-ink-900">
              Your <span className="accent-ital gradient-text">performance</span>.
            </h1>
          </div>
          {/* The red "New project lead" button that sat here went: the
              compose row above already has Project Leads, and two ways
              to the same place on one screen read as two different
              things. */}
        </div>
      </Reveal>

      {/* Performance row — admin-centric metrics */}
      <RevealStagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          Icon={IconBriefcase}
          label="Active engagements"
          value={activeLeads.toString()}
          sub={`${projectLeads.length} total leads`}
          accent="maroon"
          href="/admin/project-leads"
        />
        <StatCard
          Icon={IconCalendar}
          label="Sessions this cycle"
          value={(completedCount + upcomingBookings.length).toString()}
          sub={`${pendingCount} awaiting your reply`}
          accent="ember"
          href="/admin/bookings"
        />
        <StatCard
          Icon={IconStar}
          label="Avg course rating"
          value={`${avgCourseRating.toFixed(2)} / 5`}
          sub={`${totalCourseRatings} learner ratings`}
          accent="gold"
          href="/admin/courses"
        />
        <StatCard
          Icon={IconChat}
          label="Inquiries to action"
          value={openInquiries.toString()}
          sub="From the contact form"
          accent="cocoa"
          href="/admin/contacts"
        />
      </RevealStagger>

      <Reveal>
        <article className="card mt-10 p-6 md:p-8">
          <h2 className="mb-5 font-display text-2xl text-ink-900">Schedule</h2>
          <OverviewCalendar items={calendarItems} today={manilaYmd()} />
        </article>
      </Reveal>

      {/* Operations row — what to do next */}
      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        <Reveal>
          <Panel
            title="Next sessions"
            href="/admin/bookings"
            empty="No bookings on the calendar."
            isEmpty={upcomingBookings.length === 0}
          >
            <ul className="divide-y divide-cocoa-700/5">
              {upcomingBookings.map((b) => (
                <li key={b.id} className="flex items-start justify-between gap-4 py-4">
                  <div>
                    <p className="font-medium text-ink-900">{b.name}</p>
                    <p className="text-xs text-ink-400">{b.email}</p>
                    <p className="mt-1 text-sm text-maroon-800">
                      {formatManila(b.scheduled_at, {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })}{" "}
                      · {b.type}
                    </p>
                  </div>
                  <StatusPill status={b.status} />
                </li>
              ))}
            </ul>
          </Panel>
        </Reveal>

        <Reveal>
          <Panel
            title="Upcoming events"
            href="/admin/events"
            empty="No upcoming events."
            isEmpty={upcoming.length === 0}
          >
            <ul className="divide-y divide-cocoa-700/5">
              {upcoming.slice(0, 5).map((e) => {
                const stat = eventStats.find((s) => s.event.slug === e.slug);
                const total = e.registered + (stat?.live ?? 0);
                const pct =
                  e.capacity != null
                    ? Math.min(100, Math.round((total / e.capacity) * 100))
                    : null;
                return (
                  <li key={e.slug} className="py-4">
                    <Link
                      href={`/admin/events/${e.slug}`}
                      className="group block"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="line-clamp-1 font-medium text-ink-900 group-hover:text-maroon-800">
                            {e.title}
                          </p>
                          <p className="mt-0.5 text-xs text-ink-400">
                            {formatEventDate(e.starts_at)}
                          </p>
                        </div>
                        <span className="shrink-0 text-xs text-ink-400">
                          {total}
                          {e.capacity != null ? ` / ${e.capacity}` : ""}
                        </span>
                      </div>
                      {pct != null ? (
                        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-bone-100">
                          <div
                            style={{ width: `${pct}%` }}
                            className={cn(
                              "h-full",
                              pct >= 80
                                ? "bg-maroon-700"
                                : pct >= 50
                                ? "bg-gold-500"
                                : "bg-maroon-400",
                            )}
                          />
                        </div>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Panel>
        </Reveal>
      </div>

      <div className="mt-6">
        <Reveal>
          <Panel
            title="Recent activity"
            href="/admin/notifications"
            empty="Nothing yet."
            isEmpty={notifs.length === 0}
          >
            {/* The bell's feed, first five: new accounts, subscriptions,
                event registrations, booking requests, enrolments,
                inquiries and feedback on posts. */}
            <ul className="divide-y divide-cocoa-700/5">
              {notifs.map((n) => (
                <li key={n.id} className="py-3">
                  <Link href={n.href} className="group block">
                    <p className="text-sm text-ink-700">
                      <span className="font-medium text-ink-900 group-hover:text-maroon-800">{n.name}</span>{" "}
                      {n.text}
                    </p>
                    <p className="mt-1 text-[0.72rem] uppercase tracking-[0.1em] text-ink-400">
                      {n.meta ? `${n.meta} · ` : ""}
                      {formatManila(n.at, {
                        month: "short",
                        day: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        </Reveal>
      </div>

      {/* Only when there's a key: without one the switch can't do anything. */}
      {aiHasKey ? (
      <Reveal>
        <div className="mt-8">
          <AiLayerSwitch
            initial={{
              ai_enabled: aiSettings.ai_enabled,
              has_key: aiHasKey,
              effective: aiSettings.ai_enabled && aiHasKey,
            }}
          />
        </div>
      </Reveal>
      ) : null}
    </>
  );
}

/* ─── Subcomponents ──────────────────────────────────────────────────── */

function StatCard({
  Icon,
  label,
  value,
  sub,
  accent,
  href,
}: {
  Icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  label: string;
  value: string;
  sub: string;
  accent: "maroon" | "gold" | "ember" | "cocoa";
  href: string;
}) {
  const accents = {
    maroon: "bg-gradient-to-br from-maroon-700 to-maroon-900 text-cream-50 ring-maroon-900/20 shadow-soft",
    gold: "bg-gradient-to-br from-gold-400 to-gold-600 text-cream-50 ring-gold-700/20 shadow-soft",
    ember: "bg-gradient-to-br from-ember-400 to-ember-600 text-cream-50 ring-ember-700/20 shadow-soft",
    cocoa: "bg-gradient-to-br from-cocoa-600 to-cocoa-800 text-cream-50 ring-cocoa-900/20 shadow-soft",
  } as const;

  return (
    <RevealItem>
      <Link href={href} className="group block h-full">
        <article className="card card-hover gradient-border h-full p-6">
          <div className={cn("grid h-11 w-11 place-items-center rounded-2xl ring-1", accents[accent])}>
            <Icon className="h-5 w-5" />
          </div>
          <p className="mt-5 text-xs font-semibold uppercase tracking-[0.1em] text-ink-400">
            {label}
          </p>
          <p className="mt-1 font-display text-3xl text-ink-900">{value}</p>
          <p className="mt-1 text-xs text-ink-400">{sub}</p>
        </article>
      </Link>
    </RevealItem>
  );
}

function Panel({
  title,
  href,
  children,
  empty,
  isEmpty,
}: {
  title: string;
  href?: string;
  children: React.ReactNode;
  empty?: string;
  isEmpty?: boolean;
}) {
  return (
    <article className="card p-6">
      <header className="mb-2 flex items-center justify-between">
        <h2 className="font-display text-xl text-ink-900">{title}</h2>
        {href ? (
          <Link
            href={href}
            className="inline-flex items-center gap-1 text-xs font-medium uppercase tracking-[0.1em] text-maroon-800"
          >
            Open
            <IconArrowRight className="h-3.5 w-3.5" />
          </Link>
        ) : null}
      </header>
      {isEmpty ? (
        <p className="py-6 text-center text-sm text-ink-400">{empty}</p>
      ) : (
        children
      )}
    </article>
  );
}

function StatusPill({ status }: { status: string }) {
  const map: Record<string, string> = {
    confirmed: "bg-maroon-50 text-maroon-800",
    pending: "bg-gold-500/15 text-cocoa-900",
    rejected: "bg-cocoa-900 text-cream-50",
    cancelled: "bg-bone-100 text-ink-400",
    completed: "bg-bone-100 text-cocoa-700",
  };
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[0.7rem] font-bold uppercase tracking-[0.1em]",
        map[status] ?? "bg-bone-100 text-ink-400",
      )}
    >
      {status === "confirmed" ? "approved" : status}
    </span>
  );
}
