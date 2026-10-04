import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProjectLeads, ProjectAccess, Enrollments, accountsByEmail } from "@/lib/db/store";
import { fullCatalog } from "@/lib/catalog";
import { ProjectRoster, type RosterRow } from "@/components/admin/ProjectRoster";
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

export const metadata: Metadata = { title: "Admin · Project Lead" };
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
  const [participants, links, accounts, catalog] = await Promise.all([
    ProjectAccess.participants(lead.id).catch(() => []),
    ProjectAccess.links().catch(() => []),
    accountsByEmail().catch(() => null),
    fullCatalog().catch(() => []),
  ]);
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
          className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.22em] text-maroon-800 transition hover:text-maroon-700"
        >
          <IconChevronLeft className="h-4 w-4" />
          Back to project leads
        </Link>

        <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="rounded-full bg-maroon-50 px-2.5 py-0.5 text-[0.6rem] font-bold uppercase tracking-[0.18em] text-maroon-800">
              {lead.status}
            </span>
            <h1 className="mt-2 font-display text-display-md text-ink-900">
              {lead.title}
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-ink-400">{lead.summary}</p>
          </div>
        </div>
      </Reveal>

      <div className="mt-8 grid gap-6 xl:grid-cols-[minmax(0,1fr)_17rem]">
      <div className="min-w-0">
      <Reveal>
        <div className="grid gap-4 lg:grid-cols-3">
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

      {/* The plan comes before the paperwork: what the engagement owes
          and how far along it is, is the thing you open this page for. */}
      <Reveal>
        <div className="mt-8">
          <MeetingPlan
            leadId={lead.id}
            leadTitle={lead.title}
            contracted={lead.contractedMeetings}
            meetings={lead.meetings}
          />
        </div>
      </Reveal>

      {/* Calendar sits directly under the plan, as in the sketch: the
          table says which session is next, this is where it gets a date. */}
      {lead.contractedMeetings > 0 ? (
        <Reveal>
          <div className="mt-6">
            <LeadCalendar leadId={lead.id} meetings={lead.meetings} />
          </div>
        </Reveal>
      ) : null}

      {/* The contract, and nothing else. The document library and the
          checklist that used to sit here are gone: everything shared with
          a client now belongs to the session it was shared at, so a flat
          list beside the plan was showing the same files a second time
          and burying the one document the engagement actually hangs off.
          Same strip the Finance console shows, for the same reason. */}
      <Reveal>
        <div className="mt-6">
          <ContractOnFile leadId={lead.id} docs={lead.docs} />
        </div>
      </Reveal>
      </div>

      {/* The client's people and the courses they can open — beside the
          engagement, as in the client's sketch. */}
      <aside className="space-y-4 xl:sticky xl:top-28 xl:self-start">
        <Reveal>
          <ProjectRoster
            leadId={lead.id}
            rows={roster}
            courses={connected.map((c) => ({ id: c.id, title: c.title }))}
          />
        </Reveal>
        <Reveal>
          <div className="card p-5">
            <p className="font-display text-base text-ink-900">Connected courses</p>
            <p className="text-[0.7rem] text-ink-400">Served with the Learning Hub</p>
            {connected.length === 0 ? (
              <p className="mt-3 text-xs text-ink-400">
                None yet. Open a course in Courses and grant this company access.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {connected.map((c) => (
                  <li key={c.id}>
                    <Link
                      href={`/admin/courses/${encodeURIComponent(c.id)}`}
                      className="group flex items-center justify-between gap-2 rounded-xl border border-cocoa-700/10 bg-white px-3 py-2 transition hover:border-maroon-700/30"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-ink-900">{c.title}</span>
                        <span className="block truncate text-[0.7rem] text-ink-400">{c.category}</span>
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-0.5 text-xs text-maroon-800">
                        View <IconArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Reveal>
      </aside>
      </div>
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
    <div className="card h-full p-5">
      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-ink-400">
        {label}
      </p>
      <p className="mt-2 inline-flex items-center gap-2 font-display text-lg text-ink-900">
        {icon === "mail" ? <IconMail className="h-4 w-4 text-maroon-800" /> : null}
        {icon === "calendar" ? <IconCalendar className="h-4 w-4 text-maroon-800" /> : null}
        {value}
      </p>
      {sub ? <p className="mt-1 text-xs text-ink-400">{sub}</p> : null}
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
