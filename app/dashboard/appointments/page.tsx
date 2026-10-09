import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import {
  getCustomerContext,
  upcomingBookings,
  pastBookings,
} from "@/lib/dashboard";
import { PageHero } from "@/components/layout/PageHero";
import { Reveal, RevealStagger, RevealItem } from "@/components/ui/Reveal";
import { MyProfileBar } from "@/components/account/MyProfileBar";
import {
  AppointmentsCalendar,
  AppointmentStatusPill,
} from "@/components/dashboard/AppointmentsCalendar";
import { appointmentStatus, bookingStatus } from "@/lib/appointments";
import { formatManila } from "@/lib/time/manila";
import {
  IconArrowRight,
  IconArrowUpRight,
  IconClock,
  IconCheck,
  IconClose,
} from "@/components/icons/Icon";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Appointments" };
export const dynamic = "force-dynamic";

export default async function AppointmentsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard/appointments");
  if (user.role === "admin" || user.role === "employee") redirect("/admin");
  if (user.role === "accountant") redirect("/finance");

  const ctx = await getCustomerContext(user);
  const upcoming = upcomingBookings(ctx.bookings);
  const past = pastBookings(ctx.bookings);
  // An expired request (its date went by unanswered) isn't waiting on anyone.
  const pending = ctx.bookings.filter((b) => bookingStatus(b) === "pending");
  const approved = ctx.bookings.filter((b) => b.status === "confirmed");
  const declined = ctx.bookings.filter((b) => b.status === "rejected");
  const nextApproved = upcoming.find((b) => b.status === "confirmed");

  return (
    <>
      <PageHero
        eyebrow="My profile"
        title={
          <>
            Your{" "}
            <span className="accent-ital gradient-text">appointments</span>.
          </>
        }
        description="Every session you've requested, and where each one stands. A request stays pending until Coach Tina's team approves it — you'll see it change here and in your inbox."
      >
        <Link href="/schedule" className="btn-primary">
          Book a session <IconArrowRight />
        </Link>
      </PageHero>

      <section className="container-x pb-24">
        <MyProfileBar
          user={user}
          pendingAppointments={ctx.pendingAppointments}
          openInvoices={ctx.openInvoices}
        />

        <RevealStagger className="grid gap-4 sm:grid-cols-3">
          <CountCard
            label="Pending"
            value={pending.length}
            sub={
              pending.length > 0
                ? "Awaiting the team's confirmation"
                : "Nothing waiting"
            }
            tone="pending"
          />
          <CountCard
            label="Approved"
            value={approved.length}
            sub={
              nextApproved
                ? `Next on ${formatDay(nextApproved.scheduled_at)}`
                : "Nothing coming up"
            }
            tone="confirmed"
          />
          <CountCard
            label="Declined"
            value={declined.length}
            sub={
              declined.length > 0
                ? "Pick another time whenever you're ready"
                : "None so far"
            }
            tone="rejected"
          />
        </RevealStagger>

        {ctx.bookings.length === 0 ? (
          <Reveal>
            <div className="mt-10 rounded-3xl border-2 border-dashed border-maroon-700/20 bg-bone-50/60 p-12 text-center">
              <p className="font-script text-3xl -rotate-2 text-maroon-700/80">
                nothing booked yet
              </p>
              <p className="mx-auto mt-3 max-w-md text-sm text-ink-400">
                When you request a session it lands here straight away — marked
                pending — so you can watch it move to approved without chasing
                anyone.
              </p>
              <Link href="/schedule" className="btn-primary mt-6">
                Book a discovery call <IconArrowRight />
              </Link>
            </div>
          </Reveal>
        ) : (
          <>
            <Reveal>
              <div className="mt-10">
                <AppointmentsCalendar bookings={ctx.bookings} />
              </div>
            </Reveal>

            {/* Upcoming, in full */}
            <Reveal>
              <h2 className="mt-14 font-display text-display-md text-ink-900">
                Upcoming.
              </h2>
            </Reveal>
            {upcoming.length === 0 ? (
              <Reveal>
                <p className="mt-4 rounded-3xl border border-cocoa-700/10 bg-bone-50 p-6 text-sm text-ink-400">
                  Nothing scheduled ahead.{" "}
                  <Link
                    href="/schedule"
                    className="font-medium text-maroon-800 underline-grow"
                  >
                    Pick a time
                  </Link>
                  .
                </p>
              </Reveal>
            ) : (
              <div className="mt-6 grid gap-4 md:grid-cols-2">
                {upcoming.map((b) => (
                  <Reveal key={b.id}>
                    <article
                      className={cn(
                        "card h-full p-6",
                        b.status === "pending" &&
                          "border-gold-500/40 bg-gold-500/[0.04]",
                      )}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-maroon-800">
                            {b.type} · {b.duration_minutes} min
                          </p>
                          <p className="mt-2 font-display text-xl text-ink-900">
                            {formatManila(b.scheduled_at, {
                              weekday: "long",
                              month: "long",
                              day: "numeric",
                            })}
                          </p>
                          <p className="mt-1 text-sm text-ink-400">
                            {formatManila(b.scheduled_at, {
                              hour: "numeric",
                              minute: "2-digit",
                            })}{" "}
                            PHT
                          </p>
                        </div>
                        <AppointmentStatusPill status={b.status} />
                      </div>

                      <p className="mt-4 inline-flex items-center gap-1.5 text-xs text-ink-400">
                        <IconClock className="h-3.5 w-3.5" />
                        {appointmentStatus(b.status).blurb}
                      </p>

                      {b.status === "confirmed" && b.meeting_link ? (
                        <a
                          href={b.meeting_link}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-4 inline-flex items-center gap-2 rounded-full bg-maroon-800 px-4 py-2 text-xs font-medium text-cream-50 transition hover:bg-maroon-700"
                        >
                          Join meeting{" "}
                          <IconArrowUpRight className="h-3.5 w-3.5" />
                        </a>
                      ) : b.status === "confirmed" ? (
                        <p className="mt-4 text-xs text-ink-400">
                          Meeting link arrives 24h before the session.
                        </p>
                      ) : null}

                      <p className="mt-4 border-t border-cocoa-700/8 pt-3 text-[0.65rem] uppercase tracking-[0.18em] text-ink-400">
                        Requested {formatDay(b.created_at)}
                      </p>
                    </article>
                  </Reveal>
                ))}
              </div>
            )}

            {/* History */}
            {past.length > 0 ? (
              <Reveal>
                <h2 className="mt-16 font-display text-display-md text-ink-900">
                  History.
                </h2>
                <ul className="mt-6 divide-y divide-cocoa-700/8 overflow-hidden rounded-3xl border border-cocoa-700/8 bg-bone-50">
                  {past.map((b) => (
                    <li key={b.id} className="px-5 py-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-ink-900">
                            {formatManila(b.scheduled_at, {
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
                        <AppointmentStatusPill status={bookingStatus(b)} />
                      </div>
                      {b.status === "rejected" && b.rejection_reason ? (
                        <p className="mt-2 rounded-xl bg-cocoa-900/5 px-3 py-2 text-xs text-cocoa-700">
                          {b.rejection_reason}
                        </p>
                      ) : null}
                      {/* Declined or never answered: book it again with
                          everything filled in, just a new slot to pick. */}
                      {b.status === "rejected" || bookingStatus(b) === "expired" ? (
                        <Link
                          href={`/schedule?rebook=${b.id}`}
                          className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-maroon-800 px-4 py-2 text-xs font-medium text-cream-50 transition hover:bg-maroon-700"
                        >
                          Book again <IconArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </Reveal>
            ) : null}
          </>
        )}
      </section>
    </>
  );
}

/** A date on Manila's calendar — the page renders on a server in UTC. */
function formatDay(iso: string): string {
  return formatManila(iso, { month: "short", day: "numeric" });
}

function CountCard({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: number;
  sub: string;
  tone: "pending" | "confirmed" | "rejected";
}) {
  const Icon =
    tone === "pending" ? IconClock : tone === "confirmed" ? IconCheck : IconClose;
  return (
    <RevealItem>
      <article
        className={cn(
          "card p-6",
          tone === "pending" && value > 0 && "border-gold-500/40",
        )}
      >
        <div className="flex items-center gap-3">
          <span
            className={cn(
              "grid h-10 w-10 place-items-center rounded-2xl",
              appointmentStatus(tone).chip,
            )}
          >
            <Icon className="h-4 w-4" />
          </span>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-ink-400">
            {label}
          </p>
        </div>
        <p className="mt-4 font-display text-3xl text-ink-900">{value}</p>
        <p className="mt-1 text-xs text-ink-400">{sub}</p>
      </article>
    </RevealItem>
  );
}
