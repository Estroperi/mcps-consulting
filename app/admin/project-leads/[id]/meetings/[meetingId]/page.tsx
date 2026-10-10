import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ProjectLeads, isAiEnabled, hasAiKey, Settings } from "@/lib/db/store";
import { Reveal } from "@/components/ui/Reveal";
import { MeetingWriteUp } from "@/components/admin/MeetingWriteUp";
import { MeetingFiles } from "@/components/admin/MeetingFiles";
import { detailState, meetingLabel } from "@/lib/meetings";
import { IconChevronLeft, IconMail, IconBriefcase } from "@/components/icons/Icon";

export const metadata: Metadata = { title: "Admin · Meeting" };
export const dynamic = "force-dynamic";

export default async function MeetingDetailPage({
  params,
}: {
  params: { id: string; meetingId: string };
}) {
  const lead = await ProjectLeads.byId(params.id);
  if (!lead) notFound();

  const meeting = lead.meetings.find((m) => m.id === params.meetingId);
  if (!meeting) notFound();

  // The gate is enforced here, not only on the link that led here. A
  // session with no date or no attendance has not happened, and a URL
  // typed by hand must not be a way around that.
  const gate = detailState(meeting);
  if (!gate.open) redirect(`/admin/project-leads/${lead.id}`);

  const [aiOn, settings] = await Promise.all([isAiEnabled(), Settings.get()]);
  const aiReason = !hasAiKey()
    ? "No API key configured, so the summarizer can't run."
    : !settings.ai_enabled
      ? "The AI layer is switched off — turn it on from the admin dashboard."
      : "";

  const firstName = lead.customerName.split(" ")[0] ?? lead.customerName;
  const meetingDocs = lead.docs.filter((d) => d.meetingId === meeting.id);

  return (
    <>
      <Reveal>
        <Link
          href={`/admin/project-leads/${lead.id}`}
          className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.22em] text-maroon-800 transition hover:text-maroon-700"
        >
          <IconChevronLeft className="h-4 w-4" />
          Back to {lead.title}
        </Link>

        <div className="mt-6">
          <span className="rounded-full bg-maroon-50 px-2.5 py-0.5 text-[0.6rem] font-bold uppercase tracking-[0.18em] text-maroon-800">
            {lead.status}
          </span>
          <h1 className="mt-2 font-display text-display-md text-ink-900">
            {lead.title}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-ink-400">{lead.summary}</p>
        </div>
      </Reveal>

      <Reveal>
        <div className="mt-8 grid gap-4 lg:grid-cols-3">
          <InfoCard
            label="Customer"
            value={lead.customerName}
            sub={lead.customerEmail}
            icon="mail"
          />
          <InfoCard label="Organization" value={lead.organization} />
          <InfoCard
            label="Session"
            value={meetingLabel(meeting)}
            sub={
              meeting.scheduledAt
                ? new Date(meeting.scheduledAt).toLocaleString("en-PH", {
                    dateStyle: "medium",
                    timeStyle: "short",
                    timeZone: "Asia/Manila",
                  })
                : undefined
            }
            icon="briefcase"
          />
        </div>
      </Reveal>

      <Reveal>
        <div className="mt-8">
          <MeetingWriteUp
            leadId={lead.id}
            engagement={lead.title}
            customer={lead.customerName}
            meeting={meeting}
            aiReady={aiOn}
            aiReason={aiReason}
          />
        </div>
      </Reveal>

      {/* A no-show report has no files to share (client, 10 October 2026). */}
      {meeting.attendance !== "no_show" ? (
      <Reveal>
        <div className="mt-6">
          <MeetingFiles
            leadId={lead.id}
            meetingId={meeting.id}
            customerFirstName={firstName}
            docs={meetingDocs}
          />
        </div>
      </Reveal>
      ) : null}
    </>
  );
}

function InfoCard({
  label,
  value,
  sub,
  icon,
}: {
  label: string;
  value: string;
  sub?: string;
  icon?: "mail" | "briefcase";
}) {
  return (
    <div className="card h-full p-5">
      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-ink-400">
        {label}
      </p>
      <p className="mt-2 inline-flex items-center gap-2 font-display text-lg text-ink-900">
        {icon === "mail" ? <IconMail className="h-4 w-4 text-maroon-800" /> : null}
        {icon === "briefcase" ? (
          <IconBriefcase className="h-4 w-4 text-maroon-800" />
        ) : null}
        {value}
      </p>
      {sub ? <p className="mt-1 text-xs text-ink-400">{sub}</p> : null}
    </div>
  );
}
