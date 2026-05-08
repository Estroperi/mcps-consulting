import type { Metadata } from "next";
import Link from "next/link";
import {
  Bookings,
  Subscribers,
  ContactRequests,
  EventRegistrations,
  Notifications,
} from "@/lib/db/store";
import { events as catalog, upcomingEvents } from "@/data/events";
import { courses } from "@/data/courses";
import { posts } from "@/data/newsletter";
import { Reveal, RevealStagger, RevealItem } from "@/components/ui/Reveal";
import {
  IconCalendar,
  IconUsers,
  IconMail,
  IconChat,
  IconBookOpen,
  IconArrowRight,
  IconSparkle,
  IconStar,
} from "@/components/icons/Icon";
import { formatEventDate } from "@/data/events";
import { cn, formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Admin · Overview" };

export default async function AdminOverviewPage() {
  const [allBookings, subs, contacts, notifs] = await Promise.all([
    Bookings.listAll(),
    Subscribers.list(),
    ContactRequests.list(),
    Notifications.listAll(8),
  ]);

  // Aggregate registration counts across the catalog.
  const eventStats = await Promise.all(
    catalog.map(async (e) => ({
      event: e,
      live: await EventRegistrations.countForEvent(e.slug),
    })),
  );
  const totalRegistrations = eventStats.reduce(
    (acc, s) => acc + s.event.registered + s.live,
    0,
  );

  const upcomingBookings = allBookings
    .filter((b) => new Date(b.scheduled_at) >= new Date())
    .filter((b) => b.status === "confirmed" || b.status === "pending")
    .sort(
      (a, b) =>
        new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime(),
    )
    .slice(0, 5);

  const pendingCount = allBookings.filter((b) => b.status === "pending").length;
  const upcoming = upcomingEvents();

  return (
    <>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-script text-3xl text-maroon-700/80 -rotate-2">
            good to see you,
          </p>
          <h1 className="mt-1 font-display text-display-md text-ink-900">
            Operations <span className="accent-ital gradient-text">overview</span>.
          </h1>
          <p className="mt-2 text-sm text-ink-400">
            Made for Courageous and Purposeful Solutions — the operations
            console behind the scenes.
          </p>
        </div>
        <Link href="/admin/events/new" className="btn-primary">
          <IconSparkle className="h-4 w-4" /> New event
          <IconArrowRight />
        </Link>
      </div>

      <RevealStagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          Icon={IconCalendar}
          label="Upcoming bookings"
          value={upcomingBookings.length.toString()}
          sub={`${pendingCount} pending action`}
          accent="maroon"
          href="/admin/bookings"
        />
        <StatCard
          Icon={IconUsers}
          label="Event registrations"
          value={totalRegistrations.toLocaleString()}
          sub={`across ${upcoming.length} upcoming`}
          accent="gold"
          href="/admin/events"
        />
        <StatCard
          Icon={IconMail}
          label="Newsletter subscribers"
          value={subs.length.toLocaleString()}
          sub="Total list"
          accent="ink"
          href="/admin/subscribers"
        />
        <StatCard
          Icon={IconChat}
          label="Open inquiries"
          value={contacts.length.toLocaleString()}
          sub="From the contact form"
          accent="maroon"
          href="/admin/contacts"
        />
      </RevealStagger>

      {/* Upcoming bookings + events side by side */}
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
                      {new Date(b.scheduled_at).toLocaleString("en-US", {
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

      {/* Catalog snapshot + recent notifications */}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Reveal>
          <Panel title="Catalog snapshot">
            <div className="grid grid-cols-2 gap-4">
              <MiniStat
                Icon={IconBookOpen}
                label="Courses live"
                value={courses.length}
                sub={`${courses.filter((c) => c.tier === "premium").length} premium`}
              />
              <MiniStat
                Icon={IconStar}
                label="Field notes"
                value={posts.length}
                sub={`Latest ${formatDate(posts[0]!.publishedAt)}`}
              />
            </div>
          </Panel>
        </Reveal>

        <Reveal>
          <Panel
            title="Recent notifications"
            empty="No notifications yet."
            isEmpty={notifs.length === 0}
          >
            <ul className="divide-y divide-cocoa-700/5">
              {notifs.slice(0, 5).map((n) => (
                <li key={n.id} className="py-3">
                  <p className="text-sm font-medium text-ink-900">{n.title}</p>
                  {n.body ? (
                    <p className="mt-0.5 line-clamp-1 text-xs text-ink-400">
                      {n.body}
                    </p>
                  ) : null}
                  <p className="mt-1 text-[0.65rem] uppercase tracking-[0.22em] text-ink-400">
                    {n.kind.replace(/_/g, " ")} ·{" "}
                    {new Date(n.created_at).toLocaleString("en-US", {
                      month: "short",
                      day: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </p>
                </li>
              ))}
            </ul>
          </Panel>
        </Reveal>
      </div>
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
  accent: "maroon" | "gold" | "ink";
  href: string;
}) {
  const accents = {
    maroon: "bg-maroon-100 text-maroon-800 ring-maroon-700/15",
    gold: "bg-sand-100 text-gold-600 ring-gold-600/20",
    ink: "bg-bone-100 text-cocoa-700 ring-cocoa-700/15",
  } as const;

  return (
    <RevealItem>
      <Link href={href} className="group block h-full">
        <article className="card card-hover gradient-border h-full p-6">
          <div className={cn("grid h-11 w-11 place-items-center rounded-2xl ring-1", accents[accent])}>
            <Icon className="h-5 w-5" />
          </div>
          <p className="mt-5 text-xs font-semibold uppercase tracking-[0.22em] text-ink-400">
            {label}
          </p>
          <p className="mt-1 font-display text-3xl text-ink-900">{value}</p>
          <p className="mt-1 text-xs text-ink-400">{sub}</p>
        </article>
      </Link>
    </RevealItem>
  );
}

function MiniStat({
  Icon,
  label,
  value,
  sub,
}: {
  Icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  label: string;
  value: number;
  sub?: string;
}) {
  return (
    <div className="rounded-2xl bg-bone-100 p-4">
      <Icon className="h-5 w-5 text-maroon-800" />
      <p className="mt-3 font-display text-2xl text-ink-900">{value}</p>
      <p className="text-xs text-ink-400">{label}</p>
      {sub ? <p className="mt-1 text-[0.65rem] text-ink-400">{sub}</p> : null}
    </div>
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
            className="inline-flex items-center gap-1 text-xs font-medium uppercase tracking-[0.22em] text-maroon-800"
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
        "inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[0.6rem] font-bold uppercase tracking-[0.18em]",
        map[status] ?? "bg-bone-100 text-ink-400",
      )}
    >
      {status}
    </span>
  );
}
