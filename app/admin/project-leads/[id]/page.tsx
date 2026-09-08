import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProjectLeads } from "@/lib/db/store";
import { Reveal } from "@/components/ui/Reveal";
import { ProjectLeadDocs } from "@/components/admin/ProjectLeadDocs";
import { EngagementChecklist } from "@/components/admin/EngagementChecklist";
import { MeetingPlan } from "@/components/admin/MeetingPlan";
import { LeadCalendar } from "@/components/admin/LeadCalendar";
import { buildRequirements } from "@/lib/clairea/requirements";
import {
  IconChevronLeft,
  IconBriefcase,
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

  const firstName = lead.customerName.split(" ")[0] ?? lead.customerName;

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

      <Reveal>
        <div className="mt-8 grid gap-4 lg:grid-cols-3">
          <InfoCard
            label="Customer"
            value={lead.customerName}
            sub={lead.customerEmail}
            href={`mailto:${lead.customerEmail}`}
            icon="mail"
          />
          <InfoCard label="Organization" value={lead.organization} />
          <InfoCard
            label="Owner"
            value={lead.owner}
            sub={`Started ${new Date(lead.startedAt).toLocaleDateString()}`}
            icon="briefcase"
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

      <Reveal>
        <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr] lg:items-start">
          {/* Only what belongs to the engagement itself — the contract,
              the proposal. Anything shared at a session lives on that
              session's write-up, which is where the client looks for it. */}
          <ProjectLeadDocs
            leadId={lead.id}
            customerFirstName={firstName}
            docs={lead.docs.filter((d) => !d.meetingId)}
            readOnly={lead.contractedMeetings > 0}
          />
          <EngagementChecklist report={buildRequirements(lead.docs)} />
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
  icon?: "mail" | "briefcase";
}) {
  const inner = (
    <div className="card h-full p-5">
      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-ink-400">
        {label}
      </p>
      <p className="mt-2 inline-flex items-center gap-2 font-display text-lg text-ink-900">
        {icon === "mail" ? <IconMail className="h-4 w-4 text-maroon-800" /> : null}
        {icon === "briefcase" ? <IconBriefcase className="h-4 w-4 text-maroon-800" /> : null}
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
