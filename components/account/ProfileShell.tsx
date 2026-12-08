import Link from "next/link";
import { Accounts, Enrollments, EventRegistrations, ProjectAccess, ProjectLeads } from "@/lib/db/store";
import type { CurrentUser } from "@/lib/auth";
import { initialsOf } from "@/lib/accounts";
import { getCustomerContext } from "@/lib/dashboard";
import { allEvents } from "@/lib/events-live";
import { computeProgress } from "@/lib/meetings";
import { CompanyField } from "@/components/account/CompanyField";
import { ProfileNav, type ProfileSection } from "@/components/account/ProfileNav";
import { SessionCodePrompt } from "@/components/learning/SessionCodePrompt";
import { courseAccessFor, pendingSessionCodes } from "@/lib/learning/access";
import { IconLocation, IconMail } from "@/components/icons/Icon";

/**
 * My profile, as the client's draft of 10 October 2026 lays it out: one
 * band across the top with who the customer is — initials, name, email,
 * company — their counts (appointments, events registered, certificates)
 * and how far their project is; under it, a menu down the left — Bookings,
 * Learning Hub, Events, Project and Billing, Manage Profile — and the
 * chosen section beside it. Manage Profile lives here now, as a section,
 * and the Learning Hub is reached from here. Same fonts as the rest of
 * the site; the draft's layout, not its type.
 */
export async function ProfileShell({
  user,
  active,
  children,
}: {
  user: CurrentUser;
  active: ProfileSection;
  children: React.ReactNode;
}) {
  const [account, ctx, enrollments, owned, onRoster, events, codes, access] = await Promise.all([
    Accounts.get(user.id).catch(() => null),
    getCustomerContext(user),
    Enrollments.listForUser(user.id).catch(() => []),
    ProjectLeads.listForCustomer(user.email).catch(() => []),
    ProjectAccess.leadsForEmail(user.email).catch(() => [] as string[]),
    allEvents().catch(() => []),
    // Held sessions still waiting for this person's code — they get a
    // pop-up asking for it (client, 11 October 2026).
    pendingSessionCodes(user.email).catch(() => []),
    courseAccessFor(user.email).catch(() => null),
  ]);

  const name = account?.name || user.name || user.email.split("@")[0];
  const appointments = ctx.bookings.filter((b) => b.status !== "cancelled").length;
  // Counted by the certificate page's own rule (lib/learning/certificate.ts):
  // a finished course that is shared with them and open. A sample course
  // finished but not shared used to be counted with no e-cert to show.
  // (8 December 2026)
  const certificates = enrollments.filter(
    (e) => (e.progress ?? 0) >= 100 && Boolean(access?.unlocked.has(e.course_id)),
  ).length;
  const registered = (
    await Promise.all(
      events.map((e) =>
        EventRegistrations.listForEvent(e.slug)
          .then((list) => list.some((r) => r.email.toLowerCase() === user.email.toLowerCase()))
          .catch(() => false),
      ),
    )
  ).filter(Boolean).length;

  // Their project: one they own, else one whose roster they're on.
  const rosterLeads = await Promise.all(
    onRoster.filter((id) => !owned.some((l) => l.id === id)).map((id) => ProjectLeads.byId(id).catch(() => null)),
  );
  const project = [...owned, ...rosterLeads.filter((l): l is NonNullable<typeof l> => Boolean(l))].find(
    (l) => l.status === "active" && l.contractedMeetings > 0,
  );
  const progress = project ? computeProgress(project.meetings, project.contractedMeetings).percent : null;

  return (
    <>
      <section className="border-b border-cocoa-700/10 bg-gradient-to-br from-blush-50 via-cream-50 to-gold-500/10">
        <div className="container-x py-8 md:py-10">
          <div className="flex flex-wrap items-center gap-x-10 gap-y-6">
            <div className="flex min-w-0 items-center gap-5">
              <span
                aria-hidden
                className="grid h-20 w-20 shrink-0 place-items-center rounded-full bg-maroon-800 font-display text-3xl text-cream-50 ring-4 ring-cream-50 shadow-soft md:h-24 md:w-24"
              >
                {initialsOf(name)}
              </span>
              <div className="min-w-0">
                <h1 className="truncate font-display text-2xl font-semibold uppercase tracking-[0.02em] text-maroon-800 md:text-3xl">
                  {name}
                </h1>
                <p className="mt-0.5 inline-flex max-w-full items-center gap-1.5 text-sm text-ink-700">
                  <IconMail className="h-4 w-4 shrink-0 text-ink-400" />
                  <span className="truncate">{user.email}</span>
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-400">
                  {account?.country ? (
                    <span className="inline-flex items-center gap-1.5">
                      <IconLocation className="h-4 w-4" />
                      {account.country}
                    </span>
                  ) : null}
                  <CompanyField initial={account?.organization ?? null} />
                </div>
              </div>
            </div>

            <ul aria-label="Your activity" className="flex gap-6 sm:gap-8">
              <Stat value={appointments} label="Appointments" tone="maroon" href="/dashboard/appointments" />
              <Stat value={registered} label="Events registered" tone="ember" href="/dashboard/events" />
              <Stat value={certificates} label="Certificates" tone="gold" href="/dashboard/courses" />
            </ul>

            <div className="min-w-[14rem] flex-1">
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-ink-400">
                Project progress
              </p>
              {progress === null ? (
                <p className="mt-2 text-sm text-ink-400">No active project yet.</p>
              ) : (
                <>
                  <div className="mt-2 flex items-center gap-3">
                    <div className="h-3 flex-1 overflow-hidden rounded-full bg-gold-500/25">
                      <div style={{ width: `${progress}%` }} className="h-full rounded-full bg-maroon-800" />
                    </div>
                    <span className="font-display text-xl font-semibold text-maroon-800 tabular-nums">{progress}%</span>
                  </div>
                  <p className="mt-1 truncate text-xs text-ink-400">{project!.title}</p>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="container-x pb-20 pt-8">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-8">
          <ProfileNav
            active={active}
            pendingAppointments={ctx.pendingAppointments}
            openInvoices={ctx.openInvoices}
          />
          <div className="min-w-0">{children}</div>
        </div>
      </section>
      <SessionCodePrompt pending={codes} />
    </>
  );
}

function Stat({
  value,
  label,
  tone,
  href,
}: {
  value: number;
  label: string;
  tone: "maroon" | "ember" | "gold";
  href: string;
}) {
  const ink = { maroon: "text-maroon-800", ember: "text-ember-600", gold: "text-gold-600" }[tone];
  return (
    <li className="text-center">
      <Link
        href={href}
        className="group -m-2 flex flex-col items-center rounded-2xl p-2 transition hover:bg-cream-50/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-maroon-700"
      >
        <span className={`font-display text-3xl font-semibold tabular-nums ${ink}`}>{value}</span>
        <span className="mt-0.5 max-w-[5.5rem] text-xs leading-tight text-ink-700 underline-offset-2 group-hover:underline">
          {label}
        </span>
      </Link>
    </li>
  );
}

/**
 * The top of each part of My profile. The side menu already names the
 * section, so it isn't repeated as a heading (client, 11 October 2026) —
 * only kept for screen readers — and what's left is the section's own
 * button, when it has one.
 */
export function SectionHead({
  title,
  action,
}: {
  title: string;
  note?: string;
  action?: React.ReactNode;
}) {
  return (
    <>
      <h2 className="sr-only">{title}</h2>
      {action ? <div className="mb-4 flex flex-wrap items-center justify-end gap-2">{action}</div> : null}
    </>
  );
}
