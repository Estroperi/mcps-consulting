import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import {
  Bookings,
  Enrollments,
  Notifications,
  EventRegistrations,
} from "@/lib/db/store";
import { courses } from "@/data/courses";
import { events as eventCatalog, formatEventDate } from "@/data/events";
import { ProjectLeads } from "@/lib/db/store";
import { PageHero } from "@/components/layout/PageHero";
import { Reveal, RevealStagger, RevealItem } from "@/components/ui/Reveal";
import {
  IconCalendar,
  IconBookOpen,
  IconUsers,
  IconArrowRight,
  IconArrowUpRight,
  IconChat,
  IconCheck,
  IconBriefcase,
} from "@/components/icons/Icon";
import { cn, formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard");

  // Pull everything in parallel
  const [allBookings, enrollments, notifs] = await Promise.all([
    // Demo bookings are tied to a user_id; collect by id and email-match as fallback
    Bookings.listAll(),
    Enrollments.listForUser(user.id),
    Notifications.listForUser(user.id),
  ]);

  const myBookings = allBookings.filter(
    (b) =>
      b.user_id === user.id ||
      b.email.toLowerCase() === user.email.toLowerCase(),
  );

  const upcomingBookings = myBookings
    .filter((b) => new Date(b.scheduled_at) >= new Date())
    .filter((b) => b.status !== "cancelled" && b.status !== "rejected")
    .sort(
      (a, b) =>
        new Date(a.scheduled_at).getTime() -
        new Date(b.scheduled_at).getTime(),
    );

  const pastBookings = myBookings
    .filter(
      (b) =>
        new Date(b.scheduled_at) < new Date() ||
        b.status === "completed" ||
        b.status === "cancelled" ||
        b.status === "rejected",
    )
    .slice(0, 6);

  // Enrolled courses joined with catalog
  const enrolledCourses = enrollments
    .map((e) => ({
      ...e,
      course: courses.find((c) => c.id === e.course_id),
    }))
    .filter((e) => e.course);

  // Find events the user has registered for (by email)
  const allEventRegs = (
    await Promise.all(
      eventCatalog.map(async (e) => {
        const list = await EventRegistrations.listForEvent(e.slug);
        const mine = list.find(
          (r) => r.email.toLowerCase() === user.email.toLowerCase(),
        );
        return mine ? { event: e, registration: mine } : null;
      }),
    )
  ).filter(Boolean) as Array<{
    event: (typeof eventCatalog)[number];
    registration: { id: string; created_at: string };
  }>;

  const firstName = (user.name ?? user.email).split(" ")[0]?.split("@")[0];
  const isStaff = user.role === "admin" || user.role === "employee";
  const customerLeads = isStaff
    ? []
    : await ProjectLeads.listForCustomer(user.email);

  return (
    <>
      <PageHero
        eyebrow={isStaff ? "Your dashboard" : "Performance tracking"}
        title={
          <>
            <span className="font-script text-5xl text-maroon-700 block mb-2 -rotate-2">
              welcome back,
            </span>
            <span className="accent-ital gradient-text">{firstName}</span>.
          </>
        }
        description={
          isStaff
            ? "Your bookings, enrolled courses, registered events, and recent notifications — all in one place."
            : "Track your sessions, courses, project leads, and events with Coach Tina — all in one place."
        }
      >
        <Link href="/schedule" className="btn-primary">
          Book another session <IconArrowRight />
        </Link>
        {isStaff ? (
          <Link href="/admin" className="btn-ghost">
            Open admin console
          </Link>
        ) : null}
      </PageHero>

      <section className="container-x pb-24">
        {/* Quick stats */}
        <RevealStagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            Icon={IconCalendar}
            label="Upcoming sessions"
            value={upcomingBookings.length}
            sub={
              upcomingBookings[0]
                ? `Next: ${new Date(upcomingBookings[0].scheduled_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`
                : "Nothing booked"
            }
          />
          <StatCard
            Icon={IconBookOpen}
            label="Enrolled courses"
            value={enrolledCourses.length}
            sub={`${enrolledCourses.filter((e) => e.course?.tier === "premium").length} premium`}
          />
          <StatCard
            Icon={IconUsers}
            label="Events registered"
            value={allEventRegs.length}
          />
          <StatCard
            Icon={IconChat}
            label="Notifications"
            value={notifs.length}
            sub="From the team"
          />
        </RevealStagger>

        {/* Upcoming sessions */}
        <Reveal>
          <h2 className="mt-14 font-display text-display-md text-ink-900">
            Upcoming sessions.
          </h2>
        </Reveal>
        {upcomingBookings.length === 0 ? (
          <Reveal>
            <EmptyCard
              text="No upcoming sessions."
              cta={{ href: "/schedule", label: "Book a discovery call" }}
            />
          </Reveal>
        ) : (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {upcomingBookings.map((b) => (
              <Reveal key={b.id}>
                <article className="card p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-maroon-800">
                        {b.type} · {b.duration_minutes} min
                      </p>
                      <p className="mt-2 font-display text-xl text-ink-900">
                        {new Date(b.scheduled_at).toLocaleString("en-US", {
                          weekday: "long",
                          month: "long",
                          day: "numeric",
                        })}
                      </p>
                      <p className="mt-1 text-sm text-ink-400">
                        {new Date(b.scheduled_at).toLocaleTimeString("en-US", {
                          hour: "numeric",
                          minute: "2-digit",
                        })}{" "}
                        PHT
                      </p>
                    </div>
                    <StatusPill status={b.status} />
                  </div>

                  {b.meeting_link ? (
                    <a
                      href={b.meeting_link}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-5 inline-flex items-center gap-2 rounded-full bg-maroon-800 px-4 py-2 text-xs font-medium text-cream-50 hover:bg-maroon-700"
                    >
                      Join meeting <IconArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  ) : (
                    <p className="mt-5 text-xs text-ink-400">
                      Meeting link arrives 24h before the session.
                    </p>
                  )}
                </article>
              </Reveal>
            ))}
          </div>
        )}

        {/* Project Leads (customer view) */}
        {customerLeads.length > 0 ? (
          <>
            <Reveal>
              <div className="mt-16 flex items-end justify-between gap-3">
                <div>
                  <h2 className="font-display text-display-md text-ink-900">
                    Your <span className="accent-ital gradient-text">project leads</span>.
                  </h2>
                  <p className="mt-2 max-w-2xl text-sm text-ink-400">
                    Briefs, decks, and recordings shared by your coach. Stays
                    private to you and the team.
                  </p>
                </div>
              </div>
            </Reveal>
            <div className="mt-6 space-y-3">
              {customerLeads.map((lead) => (
                <Reveal key={lead.id}>
                  <article className="card p-6">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={cn(
                              "rounded-full px-2.5 py-0.5 text-[0.6rem] font-bold uppercase tracking-[0.18em]",
                              lead.status === "active"
                                ? "bg-maroon-50 text-maroon-800"
                                : "bg-bone-100 text-cocoa-700",
                            )}
                          >
                            {lead.status}
                          </span>
                          <span className="text-[0.65rem] uppercase tracking-[0.18em] text-ink-400">
                            With {lead.owner}
                          </span>
                        </div>
                        <h3 className="mt-1.5 font-display text-xl text-ink-900">
                          {lead.title}
                        </h3>
                        <p className="mt-1.5 max-w-3xl text-sm text-ink-400">
                          {lead.summary}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-bone-100 px-3 py-1.5 text-xs font-medium text-cocoa-700">
                        <IconBriefcase className="h-3.5 w-3.5" />
                        {lead.docs.length} doc{lead.docs.length === 1 ? "" : "s"}
                      </span>
                    </div>

                    {lead.docs.length > 0 ? (
                      <ul className="mt-5 divide-y divide-cocoa-700/5 border-t border-cocoa-700/5 pt-3">
                        {lead.docs.slice(0, 3).map((d) => (
                          <li
                            key={d.id}
                            className="flex flex-wrap items-center justify-between gap-3 py-3"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-bone-100 text-[0.6rem] font-bold uppercase tracking-[0.18em] text-cocoa-700">
                                {d.kind}
                              </span>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-medium text-ink-900">
                                  {d.name}
                                </p>
                                <p className="text-xs text-ink-400">
                                  {d.size} · shared {formatDate(d.uploadedAt)}
                                </p>
                              </div>
                            </div>
                            {d.has_bytes ? (
                              <a
                                href={`/api/admin/project-leads/${lead.id}/docs/${d.id}`}
                                download={d.name}
                                className="btn-ghost text-xs"
                                aria-label={`Download ${d.name}`}
                              >
                                Download
                                <IconArrowUpRight className="h-3.5 w-3.5" />
                              </a>
                            ) : (
                              <span className="rounded-full bg-bone-100 px-3 py-1 text-[0.65rem] uppercase tracking-[0.18em] text-ink-400">
                                Sample
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </article>
                </Reveal>
              ))}
            </div>
          </>
        ) : null}

        {/* Enrolled courses */}
        <Reveal>
          <h2 className="mt-16 font-display text-display-md text-ink-900">
            Your courses.
          </h2>
        </Reveal>
        {enrolledCourses.length === 0 ? (
          <Reveal>
            <EmptyCard
              text="Not enrolled in anything yet."
              cta={{ href: "/learning-hub", label: "Browse the Learning Hub" }}
            />
          </Reveal>
        ) : (
          <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {enrolledCourses.map(
              ({ course, enrolled_at, progress }) =>
                course && (
                  <Reveal key={course.id}>
                    <Link
                      href={`/learning-hub/${course.id}`}
                      className="group block h-full"
                    >
                      <article className="card card-hover flex h-full flex-col p-6">
                        <div
                          className={cn(
                            "h-24 rounded-2xl bg-gradient-to-br ring-1 ring-cocoa-700/10",
                            course.cover,
                          )}
                        />
                        <p className="mt-4 text-xs font-semibold uppercase tracking-[0.22em] text-maroon-800">
                          {course.category} · {course.tier}
                        </p>
                        <h3 className="mt-1 font-display text-lg text-ink-900">
                          {course.title}
                        </h3>
                        <p className="mt-1 text-xs text-ink-400">
                          Enrolled {formatDate(enrolled_at)}
                        </p>
                        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-bone-100">
                          <div
                            style={{ width: `${progress}%` }}
                            className="h-full bg-maroon-700"
                          />
                        </div>
                        <p className="mt-1 text-[0.65rem] uppercase tracking-[0.22em] text-ink-400">
                          {progress}% complete
                        </p>
                      </article>
                    </Link>
                  </Reveal>
                ),
            )}
          </div>
        )}

        {/* Registered events */}
        <Reveal>
          <h2 className="mt-16 font-display text-display-md text-ink-900">
            Your events.
          </h2>
        </Reveal>
        {allEventRegs.length === 0 ? (
          <Reveal>
            <EmptyCard
              text="Not signed up for any events yet."
              cta={{ href: "/events", label: "Browse upcoming events" }}
            />
          </Reveal>
        ) : (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {allEventRegs.map(({ event, registration }) => (
              <Reveal key={event.slug}>
                <Link href={`/events/${event.slug}`} className="group block">
                  <article className="card card-hover flex items-start gap-4 p-5">
                    <div
                      className={cn(
                        "h-14 w-14 shrink-0 rounded-2xl bg-gradient-to-br",
                        event.cover_gradient,
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-maroon-800">
                        {formatEventDate(event.starts_at)}
                      </p>
                      <p className="mt-1 line-clamp-1 font-display text-lg text-ink-900">
                        {event.title}
                      </p>
                      <p className="mt-0.5 text-xs text-ink-400">
                        Registered {formatDate(registration.created_at)} ·{" "}
                        {event.location}
                      </p>
                    </div>
                    <IconCheck className="h-5 w-5 shrink-0 self-center text-maroon-800" />
                  </article>
                </Link>
              </Reveal>
            ))}
          </div>
        )}

        {/* Past sessions */}
        {pastBookings.length > 0 ? (
          <Reveal>
            <h2 className="mt-16 font-display text-display-md text-ink-900">
              Past sessions.
            </h2>
            <ul className="mt-6 divide-y divide-cocoa-700/8 overflow-hidden rounded-3xl border border-cocoa-700/8 bg-bone-50">
              {pastBookings.map((b) => (
                <li
                  key={b.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
                >
                  <div>
                    <p className="text-sm font-medium text-ink-900">
                      {new Date(b.scheduled_at).toLocaleString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </p>
                    <p className="text-xs text-ink-400">
                      {b.type} · {b.duration_minutes} min
                    </p>
                  </div>
                  <StatusPill status={b.status} />
                </li>
              ))}
            </ul>
          </Reveal>
        ) : null}

        {/* Notifications */}
        {notifs.length > 0 ? (
          <Reveal>
            <h2 className="mt-16 font-display text-display-md text-ink-900">
              Notifications.
            </h2>
            <ul className="mt-6 space-y-2">
              {notifs.slice(0, 8).map((n) => (
                <li key={n.id} className="rounded-2xl border border-cocoa-700/8 bg-bone-50 p-5">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-maroon-800">
                    {n.kind.replace(/_/g, " ")}
                  </p>
                  <p className="mt-1.5 font-medium text-ink-900">{n.title}</p>
                  {n.body ? (
                    <p className="mt-1 text-sm text-ink-400">{n.body}</p>
                  ) : null}
                  <p className="mt-2 text-[0.65rem] uppercase tracking-[0.22em] text-ink-400">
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
          </Reveal>
        ) : null}
      </section>
    </>
  );
}

function StatCard({
  Icon,
  label,
  value,
  sub,
}: {
  Icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  label: string;
  value: number | string;
  sub?: string;
}) {
  return (
    <RevealItem>
      <article className="card p-6">
        <div className="grid h-11 w-11 place-items-center rounded-2xl bg-maroon-100 text-maroon-800 ring-1 ring-maroon-700/15">
          <Icon className="h-5 w-5" />
        </div>
        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.22em] text-ink-400">
          {label}
        </p>
        <p className="mt-1 font-display text-3xl text-ink-900">{value}</p>
        {sub ? <p className="mt-1 text-xs text-ink-400">{sub}</p> : null}
      </article>
    </RevealItem>
  );
}

function StatusPill({ status }: { status: string }) {
  const styles: Record<string, string> = {
    confirmed: "bg-maroon-50 text-maroon-800",
    pending: "bg-gold-500/15 text-cocoa-900",
    rejected: "bg-cocoa-900 text-cream-50",
    cancelled: "bg-bone-100 text-ink-400",
    completed: "bg-bone-100 text-cocoa-700",
  };
  return (
    <span
      className={cn(
        "shrink-0 rounded-full px-2.5 py-0.5 text-[0.6rem] font-bold uppercase tracking-[0.18em]",
        styles[status] ?? "bg-bone-100 text-ink-400",
      )}
    >
      {status}
    </span>
  );
}

function EmptyCard({
  text,
  cta,
}: {
  text: string;
  cta: { href: string; label: string };
}) {
  return (
    <div className="mt-6 rounded-3xl border-2 border-dashed border-maroon-700/20 bg-bone-50/60 p-10 text-center">
      <p className="font-script text-2xl text-maroon-700/80 -rotate-2">{text}</p>
      <Link href={cta.href} className="btn-ghost mt-5">
        {cta.label}
      </Link>
    </div>
  );
}
