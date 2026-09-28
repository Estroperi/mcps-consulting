import type { Metadata } from "next";
import Link from "next/link";
import {
  Subscribers,
  Bookings,
  EventRegistrations,
} from "@/lib/db/store";
import { courses } from "@/data/courses";
import { posts } from "@/data/newsletter";
import { allEvents } from "@/lib/events-live";
import { Reveal } from "@/components/ui/Reveal";
import {
  IconBookOpen,
  IconCalendar,
  IconChat,
  IconMail,
  IconSparkle,
  IconStar,
  IconUsers,
  IconArrowRight,
} from "@/components/icons/Icon";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Admin · Analytics" };
export const dynamic = "force-dynamic";

export default async function AnalyticsPage() {
  const [subs, bookings] = await Promise.all([
    Subscribers.list(),
    Bookings.listAll(),
  ]);

  // ─── Most enrolled courses ───────────────────────────────────────────
  const topCourses = [...courses]
    .sort((a, b) => b.enrolled - a.enrolled)
    .slice(0, 5);
  const maxEnrolled = topCourses[0]?.enrolled ?? 0;

  // ─── Most viewed newsletters (using read minutes × tag count as a stand-in
  //     until pageview tracking lands) ─────────────────────────────────
  const topPosts = [...posts]
    .map((p) => ({
      ...p,
      score: p.readMinutes * 12 + p.tags.length * 80 + (p.featured ? 200 : 0),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
  const maxScore = topPosts[0]?.score ?? 0;

  // ─── Most registered events ──────────────────────────────────────────
  const eventCatalog = await allEvents();
  const eventStats = await Promise.all(
    eventCatalog.map(async (e) => {
      const live = await EventRegistrations.countForEvent(e.slug);
      return { event: e, total: e.registered + live };
    }),
  );
  const topEvents = [...eventStats]
    .sort((a, b) => b.total - a.total)
    .slice(0, 5);
  const maxEventTotal = topEvents[0]?.total ?? 0;

  // ─── Subscriber growth (last 30 days, bucketed by day) ───────────────
  const days = 30;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const buckets: Array<{ key: string; label: string; count: number }> = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    buckets.push({
      key: d.toISOString().slice(0, 10),
      label: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      count: 0,
    });
  }
  for (const s of subs) {
    const key = s.created_at.slice(0, 10);
    const b = buckets.find((x) => x.key === key);
    if (b) b.count++;
  }
  const maxBucket = Math.max(1, ...buckets.map((b) => b.count));

  const completedBookings = bookings.filter((b) => b.status === "completed").length;
  const confirmedBookings = bookings.filter((b) => b.status === "confirmed").length;

  return (
    <>
      <Reveal>
        <header className="mb-8">
          <p className="inline-flex items-center gap-2 text-[0.65rem] font-semibold uppercase tracking-[0.22em] text-maroon-800">
            <IconSparkle className="h-3.5 w-3.5" />
            Data analytics & feedback
          </p>
          <h1 className="mt-2 font-display text-display-md text-ink-900">
            Analytics.
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-ink-400">
            What&rsquo;s landing — and what to double down on. Pulled live from
            your store; in the demo, counts mix seed data + real activity.
          </p>
        </header>
      </Reveal>

      {/* Top KPIs */}
      <Reveal>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Kpi
            Icon={IconMail}
            label="Total subscribers"
            value={subs.length.toLocaleString()}
            sub={`+${buckets[buckets.length - 1]?.count ?? 0} today`}
          />
          <Kpi
            Icon={IconCalendar}
            label="Confirmed bookings"
            value={confirmedBookings.toString()}
            sub={`${completedBookings} completed all-time`}
          />
          <Kpi
            Icon={IconBookOpen}
            label="Total enrollments"
            value={courses.reduce((a, c) => a + c.enrolled, 0).toLocaleString()}
            sub={`${courses.length} courses live`}
          />
          <Kpi
            Icon={IconUsers}
            label="Event registrations"
            value={eventStats
              .reduce((a, s) => a + s.total, 0)
              .toLocaleString()}
            sub={`${eventStats.length} upcoming events`}
          />
        </div>
      </Reveal>

      {/* Subscriber growth */}
      <Reveal>
        <Panel
          title="Subscriber growth — last 30 days"
          eyebrow="Newsletter sign-ups"
        >
          <div className="flex h-32 items-end gap-1">
            {buckets.map((b) => (
              <div
                key={b.key}
                className="group flex flex-1 flex-col items-center justify-end"
                title={`${b.label} — ${b.count} new`}
              >
                <span
                  className="w-full rounded-t-sm bg-gradient-to-t from-maroon-800 via-maroon-700 to-gold-500 transition-opacity group-hover:opacity-80"
                  style={{
                    height: `${(b.count / maxBucket) * 100}%`,
                    minHeight: b.count > 0 ? "4px" : "0",
                  }}
                />
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between text-[0.65rem] uppercase tracking-[0.18em] text-ink-400">
            <span>{buckets[0]?.label}</span>
            <span>{buckets[Math.floor(buckets.length / 2)]?.label}</span>
            <span>Today</span>
          </div>
        </Panel>
      </Reveal>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {/* Most enrolled courses */}
        <Reveal>
          <Panel
            title="Most enrolled courses"
            href="/admin/courses"
            eyebrow="Learning Hub"
          >
            <ul className="space-y-3">
              {topCourses.map((c) => (
                <li key={c.id}>
                  <div className="flex items-baseline justify-between text-sm">
                    <span className="font-medium text-ink-900">{c.title}</span>
                    <span className="text-ink-400">
                      {c.enrolled.toLocaleString()}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-bone-100">
                    <div
                      className={cn(
                        "h-full",
                        c.tier === "premium"
                          ? "bg-gradient-to-r from-maroon-800 to-gold-500"
                          : "bg-maroon-700",
                      )}
                      style={{
                        width: `${(c.enrolled / Math.max(1, maxEnrolled)) * 100}%`,
                      }}
                    />
                  </div>
                  <p className="mt-1 inline-flex items-center gap-2 text-[0.62rem] uppercase tracking-[0.18em] text-ink-400">
                    <span>{c.tier}</span>
                    <span>·</span>
                    <IconStar className="h-3 w-3 text-gold-500" />
                    <span>
                      {c.rating} ({c.ratingsCount})
                    </span>
                  </p>
                </li>
              ))}
            </ul>
          </Panel>
        </Reveal>

        {/* Most viewed newsletters */}
        <Reveal>
          <Panel
            title="Most read newsletter posts"
            href="/admin/newsletter"
            eyebrow="Field Notes"
          >
            <ul className="space-y-3">
              {topPosts.map((p) => (
                <li key={p.slug}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="line-clamp-1 font-medium text-ink-900">
                      {p.title}
                    </span>
                    <span className="shrink-0 text-ink-400">
                      {p.readMinutes} min · {p.tags.length} tags
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-bone-100">
                    <div
                      className="h-full bg-gradient-to-r from-cocoa-700 to-maroon-700"
                      style={{
                        width: `${(p.score / Math.max(1, maxScore)) * 100}%`,
                      }}
                    />
                  </div>
                  <p className="mt-1 text-[0.62rem] uppercase tracking-[0.18em] text-ink-400">
                    {p.category}
                  </p>
                </li>
              ))}
            </ul>
          </Panel>
        </Reveal>

        {/* Most registered events */}
        <Reveal>
          <Panel
            title="Most registered events"
            href="/admin/events"
            eyebrow="Events"
          >
            <ul className="space-y-3">
              {topEvents.map(({ event, total }) => (
                <li key={event.slug}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="line-clamp-1 font-medium text-ink-900">
                      {event.title}
                    </span>
                    <span className="shrink-0 text-ink-400">
                      {total.toLocaleString()}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-bone-100">
                    <div
                      className="h-full bg-gradient-to-r from-maroon-700 to-gold-500"
                      style={{
                        width: `${(total / Math.max(1, maxEventTotal)) * 100}%`,
                      }}
                    />
                  </div>
                  <p className="mt-1 text-[0.62rem] uppercase tracking-[0.18em] text-ink-400">
                    {event.kind} · {event.is_online ? "Online" : "In-person"}
                  </p>
                </li>
              ))}
            </ul>
          </Panel>
        </Reveal>

        {/* Subscriber sources */}
        <Reveal>
          <Panel
            title="Subscribers by source"
            href="/admin/newsletter#subscribers"
            eyebrow="Where they came from"
          >
            <SourceBreakdown subs={subs} />
          </Panel>
        </Reveal>
      </div>
    </>
  );
}

function Kpi({
  Icon,
  label,
  value,
  sub,
}: {
  Icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <article className="card p-6">
      <div className="grid h-11 w-11 place-items-center rounded-2xl bg-maroon-100 text-maroon-800 ring-1 ring-maroon-700/15">
        <Icon className="h-5 w-5" />
      </div>
      <p className="mt-5 text-xs font-semibold uppercase tracking-[0.22em] text-ink-400">
        {label}
      </p>
      <p className="mt-1 font-display text-3xl text-ink-900 tnum">{value}</p>
      {sub ? <p className="mt-1 text-xs text-ink-400">{sub}</p> : null}
    </article>
  );
}

function Panel({
  title,
  eyebrow,
  href,
  children,
}: {
  title: string;
  eyebrow?: string;
  href?: string;
  children: React.ReactNode;
}) {
  return (
    <article className="card mt-6 p-6 md:p-8 first:mt-10">
      <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          {eyebrow ? (
            <p className="text-[0.62rem] font-semibold uppercase tracking-[0.22em] text-maroon-800">
              {eyebrow}
            </p>
          ) : null}
          <h2 className="font-display text-xl text-ink-900">{title}</h2>
        </div>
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
      {children}
    </article>
  );
}

function SourceBreakdown({
  subs,
}: {
  subs: Array<{ source: string }>;
}) {
  const counts = new Map<string, number>();
  for (const s of subs) counts.set(s.source, (counts.get(s.source) ?? 0) + 1);
  const rows = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...rows.map((r) => r[1]));
  if (rows.length === 0)
    return <p className="text-sm text-ink-400">No subscribers yet.</p>;
  return (
    <ul className="space-y-3">
      {rows.map(([source, count]) => (
        <li key={source}>
          <div className="flex items-baseline justify-between text-sm">
            <span className="font-medium capitalize text-ink-900">
              {source.replace(/-/g, " ")}
            </span>
            <span className="text-ink-400 tnum">{count}</span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-bone-100">
            <div
              className="h-full bg-gradient-to-r from-gold-500 to-maroon-700"
              style={{ width: `${(count / max) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
