import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { Enrollments, EventRegistrations } from "@/lib/db/store";
import { courses } from "@/data/courses";
import { events as eventCatalog, formatEventDate } from "@/data/events";
import { ProjectLeads } from "@/lib/db/store";
import {
  getCustomerContext,
  upcomingBookings,
  pastBookings,
} from "@/lib/dashboard";
import { peso, summarizeBilling } from "@/lib/finance";
import { PageHero } from "@/components/layout/PageHero";
import { Reveal, RevealStagger, RevealItem } from "@/components/ui/Reveal";
import { DashboardTabs } from "@/components/dashboard/DashboardTabs";
import { AppointmentStatusPill } from "@/components/dashboard/AppointmentsCalendar";
import {
  IconCalendar,
  IconBookOpen,
  IconUsers,
  IconArrowRight,
  IconArrowUpRight,
  IconCheck,
  IconBriefcase,
  IconClock,
  IconLightning,
  IconBell,
} from "@/components/icons/Icon";
import { cn, formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard");
  // Staff have their own consoles — /dashboard is for customers only.
  if (user.role === "admin" || user.role === "employee") redirect("/admin");
  if (user.role === "accountant") redirect("/finance");

  // Pull everything in parallel
  const [ctx, enrollments] = await Promise.all([
    getCustomerContext(user),
    Enrollments.listForUser(user.id),
  ]);

  // course_id → latest payment status, so premium cards can show "under review".
  const paymentByCourse = new Map<string, string>();
  for (const p of ctx.payments) {
    if (p.course_id && !paymentByCourse.has(p.course_id)) {
      paymentByCourse.set(p.course_id, p.status);
    }
  }

  const upcoming = upcomingBookings(ctx.bookings);
  const past = pastBookings(ctx.bookings).slice(0, 6);
  const billing = summarizeBilling(ctx.invoices, ctx.payments);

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
  const customerLeads = await ProjectLeads.listForCustomer(user.email);

  // How far through the enrolled material this person is, overall.
  const overallProgress =
    enrolledCourses.length > 0
      ? Math.round(
          enrolledCourses.reduce((sum, e) => sum + (e.progress ?? 0), 0) /
            enrolledCourses.length,
        )
      : 0;

  /* ─── Up next ─────────────────────────────────────────────────────────
   *
   * One chronological list of everything with a date attached —
   * sessions, events, and the next instalment due. Three separate
   * "upcoming" panels made you assemble the week in your head; this
   * answers "what's coming?" in one read.
   */
  const now = Date.now();
  const reminders: Array<{
    key: string;
    kind: string;
    title: string;
    detail: string;
    at: Date;
    href: string;
    urgent?: boolean;
  }> = [];

  for (const b of upcoming.slice(0, 4)) {
    reminders.push({
      key: `booking-${b.id}`,
      kind: b.status === "pending" ? "Awaiting approval" : "Session",
      title: `${b.type[0]!.toUpperCase()}${b.type.slice(1)} session`,
      detail:
        b.status === "pending"
          ? "Requested — we'll confirm this slot shortly"
          : b.meeting_link
            ? "Confirmed · meeting link ready"
            : "Confirmed · link arrives 24h before",
      at: new Date(b.scheduled_at),
      href: "/dashboard/appointments",
      urgent: b.status === "pending",
    });
  }

  for (const { event } of allEventRegs) {
    const at = new Date(event.starts_at);
    if (at.getTime() < now) continue;
    reminders.push({
      key: `event-${event.slug}`,
      kind: "Event",
      title: event.title,
      detail: `You're registered · ${event.location}`,
      at,
      href: `/events/${event.slug}`,
    });
  }

  for (const inv of ctx.invoices) {
    if (inv.status === "void") continue;
    const bal = summarizeBilling([inv], ctx.payments);
    if (bal.outstanding <= 0) continue;
    const nextDue = inv.installments.find((t) => {
      const paidTo = ctx.payments
        .filter((p) => p.installment_id === t.id && p.status === "verified")
        .reduce((s, p) => s + p.amount, 0);
      return paidTo < t.amount;
    });
    if (!nextDue) continue;
    reminders.push({
      key: `invoice-${inv.id}`,
      kind: "Payment due",
      title: `${inv.number} — ${nextDue.label}`,
      detail: `${peso(bal.outstanding)} outstanding on ${inv.lead_title}`,
      at: new Date(nextDue.due_at),
      href: "/dashboard/billing",
      urgent: new Date(nextDue.due_at).getTime() < now,
    });
  }

  reminders.sort((a, b) => a.at.getTime() - b.at.getTime());

  return (
    <>
      <PageHero
        eyebrow="Performance tracking"
        title={
          <>
            <span className="font-script text-5xl text-maroon-700 block mb-2 -rotate-2">
              welcome back,
            </span>
            <span className="accent-ital gradient-text">{firstName}</span>.
          </>
        }
        description="Sessions, courses, events and billing — everything you have running with Coach Tina, and what each one is waiting on."
      >
        <Link href="/schedule" className="btn-primary">
          Book another session <IconArrowRight />
        </Link>
      </PageHero>

      <section className="container-x pb-24">
        <DashboardTabs
          pendingAppointments={ctx.pendingAppointments}
          openInvoices={ctx.openInvoices}
        />

        {/* Quick stats */}
        <RevealStagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            Icon={IconCalendar}
            label="Appointments"
            value={upcoming.length}
            sub={
              ctx.pendingAppointments > 0
                ? `${ctx.pendingAppointments} awaiting confirmation`
                : upcoming[0]
                  ? `Next: ${new Date(upcoming[0].scheduled_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`
                  : "Nothing booked"
            }
            highlight={ctx.pendingAppointments > 0}
          />
          <StatCard
            Icon={IconBookOpen}
            label="Course progress"
            value={`${overallProgress}%`}
            sub={
              enrolledCourses.length > 0
                ? `Across ${enrolledCourses.length} course${enrolledCourses.length === 1 ? "" : "s"}`
                : "Not enrolled yet"
            }
          />
          <StatCard
            Icon={IconUsers}
            label="Events registered"
            value={allEventRegs.length}
            sub={
              allEventRegs.length > 0
                ? `${allEventRegs.length} confirmed`
                : "Nothing on the calendar"
            }
          />
          <StatCard
            Icon={IconLightning}
            label="Outstanding"
            value={peso(ctx.outstanding)}
            sub={
              ctx.outstanding > 0
                ? `${ctx.openInvoices} invoice${ctx.openInvoices === 1 ? "" : "s"} to settle`
                : billing.count > 0
                  ? "All settled — thank you"
                  : "Nothing billed"
            }
            highlight={ctx.outstanding > 0}
          />
        </RevealStagger>

        {/* Up next — sessions, events and payments on one timeline */}
        {reminders.length > 0 ? (
          <Reveal>
            <div className="mt-10 rounded-3xl border border-cocoa-700/10 bg-bone-50 p-6 shadow-soft md:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="inline-flex items-center gap-2 font-display text-2xl text-ink-900">
                  <IconBell className="h-5 w-5 text-maroon-800" />
                  Up next.
                </h2>
                <span className="text-[0.65rem] uppercase tracking-[0.2em] text-ink-400">
                  Sessions · events · payments
                </span>
              </div>
              <ul className="mt-5 divide-y divide-cocoa-700/8">
                {reminders.slice(0, 5).map((r) => (
                  <li key={r.key}>
                    <Link
                      href={r.href}
                      className="group flex flex-wrap items-center gap-4 py-3.5"
                    >
                      <div
                        className={cn(
                          "grid w-14 shrink-0 place-items-center rounded-2xl px-2 py-1.5 text-center",
                          r.urgent
                            ? "bg-gold-500/20 text-cocoa-900"
                            : "bg-maroon-50 text-maroon-800",
                        )}
                      >
                        <span className="text-[0.55rem] font-bold uppercase tracking-[0.18em]">
                          {r.at.toLocaleDateString("en-US", { month: "short" })}
                        </span>
                        <span className="font-display text-lg leading-none">
                          {r.at.getDate()}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[0.6rem] font-semibold uppercase tracking-[0.18em] text-ink-400">
                          {r.kind} · {countdown(r.at, now)}
                        </p>
                        <p className="truncate font-medium text-ink-900">
                          {r.title}
                        </p>
                        <p className="truncate text-xs text-ink-400">
                          {r.detail}
                        </p>
                      </div>
                      <IconArrowRight className="h-4 w-4 shrink-0 text-ink-400 transition group-hover:translate-x-0.5 group-hover:text-maroon-800" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        ) : null}

        {/* Upcoming sessions */}
        <Reveal>
          <div className="mt-14 flex flex-wrap items-end justify-between gap-3">
            <h2 className="font-display text-display-md text-ink-900">
              Upcoming sessions.
            </h2>
            <Link
              href="/dashboard/appointments"
              className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-maroon-800 transition hover:gap-2"
            >
              All appointments <IconArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </Reveal>
        {upcoming.length === 0 ? (
          <Reveal>
            <EmptyCard
              text="No upcoming sessions."
              cta={{ href: "/schedule", label: "Book a discovery call" }}
            />
          </Reveal>
        ) : (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {upcoming.slice(0, 4).map((b) => (
              <Reveal key={b.id}>
                <article
                  className={cn(
                    "card p-6",
                    b.status === "pending" &&
                      "border-gold-500/40 bg-gold-500/[0.04]",
                  )}
                >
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
                    <AppointmentStatusPill status={b.status} />
                  </div>

                  {b.status === "pending" ? (
                    <p className="mt-5 inline-flex items-center gap-1.5 text-xs text-cocoa-700">
                      <IconClock className="h-3.5 w-3.5" />
                      Waiting on confirmation — we&rsquo;ll email you.
                    </p>
                  ) : b.meeting_link ? (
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
                        {course.tier === "premium" &&
                        paymentByCourse.get(course.id) === "verified" ? (
                          <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-maroon-50 px-2.5 py-0.5 text-[0.6rem] font-bold uppercase tracking-[0.18em] text-maroon-800">
                            <IconCheck className="h-3 w-3" /> Paid
                          </span>
                        ) : null}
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
        {past.length > 0 ? (
          <Reveal>
            <h2 className="mt-16 font-display text-display-md text-ink-900">
              Past sessions.
            </h2>
            <ul className="mt-6 divide-y divide-cocoa-700/8 overflow-hidden rounded-3xl border border-cocoa-700/8 bg-bone-50">
              {past.map((b) => (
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
                    <p className="text-xs capitalize text-ink-400">
                      {b.type} · {b.duration_minutes} min
                    </p>
                  </div>
                  <AppointmentStatusPill status={b.status} />
                </li>
              ))}
            </ul>
          </Reveal>
        ) : null}

        {/* Billing — the short version; the detail lives on its own tab */}
        {billing.count > 0 ? (
          <Reveal>
            <div className="mt-16 rounded-3xl border border-cocoa-700/10 bg-bone-50 p-6 shadow-soft md:p-8">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 className="font-display text-display-md text-ink-900">
                    Billing.
                  </h2>
                  <p className="mt-2 max-w-xl text-sm text-ink-400">
                    {ctx.outstanding > 0
                      ? `${peso(ctx.outstanding)} still owing across ${ctx.openInvoices} invoice${ctx.openInvoices === 1 ? "" : "s"}. Settle a tranche online and the balance updates straight away.`
                      : "Everything invoiced to you has been settled. Your receipts stay available here."}
                  </p>
                </div>
                <Link href="/dashboard/billing" className="btn-primary">
                  Open billing <IconArrowRight />
                </Link>
              </div>

              <div className="mt-6 h-2 overflow-hidden rounded-full bg-bone-100">
                <div
                  style={{
                    width: `${billing.billed > 0 ? Math.round((billing.collected / billing.billed) * 100) : 0}%`,
                  }}
                  className="h-full rounded-full bg-gradient-to-r from-maroon-800 to-gold-500"
                />
              </div>
              <div className="mt-2 flex flex-wrap justify-between gap-2 text-xs text-ink-400">
                <span>{peso(billing.collected)} paid</span>
                <span>{peso(billing.billed)} contracted</span>
              </div>
            </div>
          </Reveal>
        ) : null}
      </section>
    </>
  );
}

/** "in 3 days" / "tomorrow" / "today" — relative, in plain words. */
function countdown(at: Date, now: number): string {
  const days = Math.round((at.getTime() - now) / 86_400_000);
  if (days < 0) return `${Math.abs(days)}d overdue`;
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  if (days < 7) return `in ${days} days`;
  if (days < 30) return `in ${Math.round(days / 7)} week${days < 14 ? "" : "s"}`;
  return at.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function StatCard({
  Icon,
  label,
  value,
  sub,
  highlight,
}: {
  Icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  label: string;
  value: number | string;
  sub?: string;
  /** Draws attention when something is waiting on someone. */
  highlight?: boolean;
}) {
  return (
    <RevealItem>
      <article
        className={cn(
          "card p-6",
          highlight && "border-gold-500/40 bg-gold-500/[0.05]",
        )}
      >
        <div
          className={cn(
            "grid h-11 w-11 place-items-center rounded-2xl ring-1",
            highlight
              ? "bg-gold-500/20 text-cocoa-900 ring-gold-500/30"
              : "bg-maroon-100 text-maroon-800 ring-maroon-700/15",
          )}
        >
          <Icon className="h-5 w-5" />
        </div>
        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.22em] text-ink-400">
          {label}
        </p>
        <p className="mt-1 font-display text-3xl tabular-nums text-ink-900">
          {value}
        </p>
        {sub ? <p className="mt-1 text-xs text-ink-400">{sub}</p> : null}
      </article>
    </RevealItem>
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
