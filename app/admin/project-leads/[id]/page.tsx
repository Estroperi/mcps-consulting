import type { Metadata } from "next";
import { summaryAddsToTitle } from "@/lib/leads/summary";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProjectLeads, ProjectAccess, Enrollments, SessionCheckins, Accounts, accountsByEmail } from "@/lib/db/store";
import { fullCatalog } from "@/lib/catalog";
import { ProjectRoster, type RosterPerson, type RosterRow } from "@/components/admin/ProjectRoster";
import { Reveal } from "@/components/ui/Reveal";
import { ContractOnFile } from "@/components/admin/ContractOnFile";
import { MeetingPlan } from "@/components/admin/MeetingPlan";
import { LeadCalendar } from "@/components/admin/LeadCalendar";
import {
  IconArrowRight,
  IconChevronLeft,
  IconCalendar,
  IconMail,
} from "@/components/icons/Icon";

export const metadata: Metadata = { title: "Consultant · Project Lead" };
export const dynamic = "force-dynamic";

export default async function ProjectLeadDetail({
  params,
}: {
  params: { id: string };
}) {
  const lead = await ProjectLeads.byId(params.id);
  if (!lead) notFound();

  // The roster and the courses it opens (the client's review of
  // 3 October 2026). Read loosely: until migration 025 runs both are empty.
  const [participants, links, accounts, catalog, checkins, registered] = await Promise.all([
    ProjectAccess.participants(lead.id).catch(() => []),
    ProjectAccess.links().catch(() => []),
    accountsByEmail().catch(() => null),
    fullCatalog().catch(() => []),
    SessionCheckins.forLead(lead.id).catch(() => null),
    Accounts.list().catch(() => []),
  ]);
  // Who can be put on the roster: registered customer accounts that are
  // open (client, 11 October 2026 — no one who hasn't signed up).
  const people: RosterPerson[] = registered
    .filter((a) => a.role === "client" && a.status === "active")
    .map((a) => ({ id: a.id, name: a.name || a.email, email: a.email, organization: a.organization }))
    .sort((a, b) => a.name.localeCompare(b.name));
  // How many attendees typed each held session's code.
  const checkinCounts: Record<string, number> = {};
  for (const c of checkins ?? []) checkinCounts[c.meetingId] = (checkinCounts[c.meetingId] ?? 0) + 1;
  // And who they were, for the code pop-up (client, 28 November 2026).
  const nameFor = (email: string) =>
    participants.find((p) => p.email.toLowerCase() === email.toLowerCase())?.name ||
    registered.find((a) => a.email.toLowerCase() === email.toLowerCase())?.name ||
    email;
  const codeAttendees: Record<string, { name: string; email: string; at: string }[]> = {};
  for (const c of [...(checkins ?? [])].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
    (codeAttendees[c.meetingId] ??= []).push({ name: nameFor(c.email), email: c.email, at: c.createdAt });
  }
  const connected = links
    .filter((l) => l.lead_id === lead.id)
    .map((l) => catalog.find((c) => c.id === l.course_id))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));

  // How far each person is through each connected course (the client's
  // review of 4 October 2026): their enrolment's progress, null where they
  // haven't started it or have no account yet.
  const userIdOf = (email: string) => accounts?.get(email) ?? null;
  const enrolments = await Enrollments.listForUsers(
    participants.map((p) => userIdOf(p.email)).filter((id): id is string => Boolean(id)),
  ).catch(() => []);
  const roster: RosterRow[] = participants.map((p) => {
    const userId = userIdOf(p.email);
    const progress = connected.map((c) => {
      const e = userId ? enrolments.find((x) => x.user_id === userId && x.course_id === c.id) : undefined;
      return { courseId: c.id, percent: e ? e.progress : null };
    });
    return {
      id: p.id,
      name: p.name,
      email: p.email,
      status:
        lead.status !== "active"
          ? "paused"
          : accounts && !accounts.has(p.email)
            ? "no_account"
            : "active",
      progress,
      // Courses not started count as 0% of the whole.
      overall:
        connected.length === 0
          ? null
          : Math.round(progress.reduce((sum, x) => sum + (x.percent ?? 0), 0) / connected.length),
    };
  });

  return (
    <>
      <Reveal>
        <Link
          href="/admin/project-leads"
          className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.1em] text-maroon-800 transition hover:text-maroon-700"
        >
          <IconChevronLeft className="h-4 w-4" />
          Back to project leads
        </Link>

        <div className="mt-5">
          <span className="rounded-full bg-maroon-50 px-2.5 py-0.5 text-[0.7rem] font-bold uppercase tracking-[0.1em] text-maroon-800">
            {lead.status}
          </span>
          <h1 className="mt-2 font-display text-display-md text-ink-900">
            {lead.title}
          </h1>
          {summaryAddsToTitle(lead.summary, lead.title) ? (
            <p className="mt-2 max-w-3xl text-sm text-ink-400">{lead.summary}</p>
          ) : null}
        </div>
      </Reveal>

      {/* Laid out to fit the screen (client, 10 October 2026): three
          smaller cards across the top, all the same width; under them the
          Session Tracker, and beside it — as wide as "Date started" — the
          calendar with the enrolled employees and the connected courses
          under it, the column ending where the tracker ends. */}
      <Reveal>
        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          <InfoCard
            label="Customer"
            value={lead.customerName}
            sub={lead.customerEmail}
            href={`mailto:${lead.customerEmail}`}
            icon="mail"
          />
          <InfoCard label="Organization" value={lead.organization} />
          {/* When the engagement started: the day its contract was signed,
              read from the contract or entered when the lead was opened. */}
          <InfoCard
            label="Date started"
            value={new Date(lead.startedAt).toLocaleDateString("en-US", {
              month: "long",
              day: "numeric",
              year: "numeric",
              timeZone: "Asia/Manila",
            })}
            sub="The day the contract was signed"
            icon="calendar"
          />
        </div>
      </Reveal>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        {/* The plan comes before the paperwork: what the engagement owes
            and how far along it is, is the thing you open this page for. */}
        <div className="min-w-0 lg:col-span-2">
          <MeetingPlan
            leadId={lead.id}
            leadTitle={lead.title}
            contracted={lead.contractedMeetings}
            meetings={lead.meetings}
            courses={connected.filter((c) => c.delivery === "sync").map((c) => ({ id: c.id, title: c.title }))}
            checkins={checkinCounts}
            attendees={codeAttendees}
            roster={participants.map((p) => ({ name: p.name, email: p.email }))}
          />
        </div>

        <aside className="flex min-w-0 flex-col gap-4">
          {lead.contractedMeetings > 0 ? (
            <LeadCalendar leadId={lead.id} meetings={lead.meetings} />
          ) : null}
          {/* The client's people and the courses they can open. */}
          <div className="grid flex-1 grid-cols-2 gap-4">
            <ProjectRoster
              leadId={lead.id}
              rows={roster}
              courses={connected.map((c) => ({ id: c.id, title: c.title }))}
              people={people}
              className="h-full"
            />
            <div className="card flex h-full flex-col p-4">
              <p className="text-center text-[0.72rem] font-bold uppercase tracking-[0.1em] text-ink-900">
                Connected courses
              </p>
              {connected.length === 0 ? (
                <p className="mt-3 text-center text-xs text-ink-400">
                  None yet. Open a course in Courses and grant this company access.
                </p>
              ) : (
                <ul className="mt-3 space-y-1.5">
                  {connected.map((c) => (
                    <li key={c.id}>
                      <Link
                        href={`/admin/courses/${encodeURIComponent(c.id)}`}
                        className="group flex items-center justify-between gap-1 rounded-xl border border-cocoa-700/10 bg-white px-2.5 py-1.5 transition hover:border-maroon-700/30"
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-xs font-medium text-ink-900">{c.title}</span>
                          <span className="block text-[0.7rem] uppercase tracking-[0.08em] text-ink-400">
                            {c.delivery === "sync" ? "Session code" : "Self-paced"}
                          </span>
                        </span>
                        <IconArrowRight className="h-3 w-3 shrink-0 text-maroon-800 transition-transform group-hover:translate-x-0.5" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              {/* A session-code course stays locked for everyone until a held
                  session issues its code (client, 13 November 2026: the
                  course "can not be accessed" — no code had been issued). */}
              {connected.some((c) => c.delivery === "sync") &&
              !lead.meetings.some((m) => m.attendance === "present" && m.accessCode) ? (
                <p className="mt-3 rounded-xl bg-gold-500/10 px-2.5 py-2 text-[0.7rem] leading-snug text-cocoa-900">
                  Session-code courses stay locked until you issue a code: in the Session Tracker, click{" "}
                  <span className="font-semibold">Issue a course code</span> under a held session, pick the
                  course and press <span className="font-semibold">Issue code</span>. Employees type it in
                  their Learning Hub.
                </p>
              ) : null}
            </div>
          </div>
        </aside>
      </div>

      {/* The contract, and what it says. The document library and the
          checklist that used to sit here are gone: everything shared with
          a client belongs to the session it was shared at. */}
      <Reveal>
        <div className="mt-6">
          <ContractOnFile leadId={lead.id} docs={lead.docs} contract={lead.contract ?? null} />
        </div>
      </Reveal>
    </>
  );
}

function InfoCard({
  label,
  value,
  sub,
  href,
  icon,
}: {
  label: string;
  value: string;
  sub?: string;
  href?: string;
  icon?: "mail" | "calendar";
}) {
  const inner = (
    <div className="card h-full px-5 py-3.5">
      <p className="text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-ink-400">
        {label}
      </p>
      <p className="mt-1 inline-flex items-center gap-2 font-display text-base text-ink-900">
        {icon === "mail" ? <IconMail className="h-4 w-4 text-maroon-800" /> : null}
        {icon === "calendar" ? <IconCalendar className="h-4 w-4 text-maroon-800" /> : null}
        {value}
      </p>
      {sub ? <p className="mt-0.5 truncate text-[0.7rem] text-ink-400">{sub}</p> : null}
    </div>
  );

  return href ? (
    <a href={href} className="block">
      {inner}
    </a>
  ) : (
    inner
  );
}
