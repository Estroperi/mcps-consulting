import type { Metadata } from "next";
import { summaryAddsToTitle } from "@/lib/leads/summary";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  ProjectAccess,
  ProjectLeads,
  SessionCheckins,
  isAiEnabled,
  hasAiKey,
  Settings,
} from "@/lib/db/store";
import { fullCatalog } from "@/lib/catalog";
import { formatManila } from "@/lib/time/manila";
import { Reveal } from "@/components/ui/Reveal";
import { MeetingWriteUp } from "@/components/admin/MeetingWriteUp";
import { MeetingFiles } from "@/components/admin/MeetingFiles";
import { detailState, meetingLabel } from "@/lib/meetings";
import { IconChevronLeft, IconMail, IconBriefcase } from "@/components/icons/Icon";

export const metadata: Metadata = { title: "Consultant · Meeting" };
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

  const held = meeting.attendance === "present";
  const [aiOn, settings, checkins, roster, catalog] = await Promise.all([
    isAiEnabled(),
    Settings.get(),
    held ? SessionCheckins.forLead(lead.id).catch(() => null) : Promise.resolve(null),
    held ? ProjectAccess.participants(lead.id).catch(() => []) : Promise.resolve([]),
    held && meeting.courseId ? fullCatalog().catch(() => []) : Promise.resolve([]),
  ]);
  // Who typed this session's code — its attendance list (client, 11
  // October 2026), kept apart from the course they opened.
  const attended = (checkins ?? [])
    .filter((c) => c.meetingId === meeting.id)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const nameOf = (email: string) => roster.find((p) => p.email.toLowerCase() === email)?.name ?? email;
  const notYet = roster.filter((p) => !attended.some((c) => c.email === p.email.toLowerCase()));
  const courseTitle = meeting.courseId ? catalog.find((c) => c.id === meeting.courseId)?.title ?? null : null;
  const aiReason = !hasAiKey()
    ? "No API key configured, so the summarizer can't run."
    : !settings.ai_enabled
      ? "The AI layer is switched off — turn it on from the consultant dashboard."
      : "";

  const firstName = lead.customerName.split(" ")[0] ?? lead.customerName;
  const meetingDocs = lead.docs.filter((d) => d.meetingId === meeting.id);

  return (
    <>
      <Reveal>
        <Link
          href={`/admin/project-leads/${lead.id}`}
          className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.1em] text-maroon-800 transition hover:text-maroon-700"
        >
          <IconChevronLeft className="h-4 w-4" />
          Back to {lead.title}
        </Link>

        <div className="mt-6">
          <span className="rounded-full bg-maroon-50 px-2.5 py-0.5 text-[0.7rem] font-bold uppercase tracking-[0.1em] text-maroon-800">
            {lead.status}
          </span>
          <h1 className="mt-2 font-display text-display-md text-ink-900">
            {lead.title}
          </h1>
          {summaryAddsToTitle(lead.summary, lead.title) ? (
            <p className="mt-2 max-w-2xl text-sm text-ink-400">{lead.summary}</p>
          ) : null}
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

      {/* Held: who attended — everyone who typed the session's code. */}
      {held ? (
        <Reveal>
          <section className="card mt-8 p-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-xl text-ink-900">Attendees</h2>
                <p className="mt-1 text-xs text-ink-400">
                  The enrolled employees who typed this session&rsquo;s code
                  {meeting.accessCode ? (
                    <>
                      {" "}
                      <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 font-mono font-bold tracking-[0.12em] text-emerald-900">
                        {meeting.accessCode}
                      </span>
                    </>
                  ) : null}{" "}
                  — it opened {courseTitle ?? "the project's courses"} for them and is their attendance.
                </p>
                {meeting.attendanceMarkedBy ? (
                  <p className="mt-1 text-xs text-ink-400">
                    Code issued by{" "}
                    <span className="font-semibold text-ink-900">{meeting.attendanceMarkedBy}</span>
                    {meeting.attendanceMarkedAt
                      ? ` · ${formatManila(meeting.attendanceMarkedAt, { month: "short", day: "numeric", year: "numeric" })}`
                      : ""}
                  </p>
                ) : null}
              </div>
              <p className="font-display text-2xl tabular-nums text-ink-900">
                {attended.length}
                <span className="text-sm text-ink-400"> / {roster.length} enrolled</span>
              </p>
            </div>
            {checkins === null ? (
              <p className="mt-4 rounded-2xl bg-gold-500/10 px-4 py-3 text-xs text-cocoa-900">
                Attendance by code starts once migration 030 has run in Supabase.
              </p>
            ) : attended.length === 0 ? (
              <p className="mt-4 rounded-2xl border border-dashed border-cocoa-700/15 px-4 py-6 text-center text-xs text-ink-400">
                No one has typed the code yet.
              </p>
            ) : (
              <ol className="mt-4 divide-y divide-cocoa-700/8 overflow-hidden rounded-2xl border border-cocoa-700/10 bg-white">
                {attended.map((c, i) => (
                  <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm">
                    <span className="min-w-0">
                      <span className="mr-2 text-xs tabular-nums text-ink-400">{i + 1}.</span>
                      <span className="font-medium text-ink-900">{nameOf(c.email)}</span>
                      <span className="ml-2 text-xs text-ink-400">{c.email}</span>
                    </span>
                    <span className="text-xs text-ink-400">
                      Present · {formatManila(c.createdAt, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                    </span>
                  </li>
                ))}
              </ol>
            )}
            {checkins !== null && notYet.length > 0 ? (
              <p className="mt-3 text-xs text-ink-400">
                Not checked in: {notYet.map((p) => p.name).join(", ")}
              </p>
            ) : null}
          </section>
        </Reveal>
      ) : null}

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
      <p className="text-xs font-semibold uppercase tracking-[0.1em] text-ink-400">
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
