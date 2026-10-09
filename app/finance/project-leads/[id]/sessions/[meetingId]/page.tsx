import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProjectLeads } from "@/lib/db/store";
import { Reveal } from "@/components/ui/Reveal";
import { ATTENDANCE_LABEL, meetingLabel } from "@/lib/meetings";
import { IconArrowUpRight, IconChevronLeft } from "@/components/icons/Icon";

export const metadata: Metadata = { title: "Finance · Shared document" };
export const dynamic = "force-dynamic";

/**
 * What was shared at one session, for the accountant — "View shared
 * document" in the Session Tracker lands here.
 *
 * Read-only by construction: the write-up once the admin has shared it
 * (before that it is still a draft, and not the accountant's to read),
 * and the files attached to the session. Nothing here can be edited;
 * the session is the admin's record, and the accountant bills from it.
 * The finance layout has already checked this is someone allowed in.
 */
export default async function FinanceSessionPage({
  params,
}: {
  params: { id: string; meetingId: string };
}) {
  const lead = await ProjectLeads.byId(params.id);
  if (!lead) notFound();
  const meeting = lead.meetings.find((m) => m.id === params.meetingId);
  if (!meeting) notFound();

  const files = lead.docs.filter((d) => d.meetingId === meeting.id);
  const writeUp = meeting.minutesLocked ? meeting.minutes?.trim() || meeting.aiSummary?.trim() : null;
  const when = meeting.scheduledAt
    ? new Date(meeting.scheduledAt).toLocaleString("en-PH", {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
        timeZone: "Asia/Manila",
      })
    : null;

  return (
    <>
      <Reveal>
        <Link
          href={`/finance/project-leads/${lead.id}`}
          className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.22em] text-maroon-800 transition hover:text-maroon-700"
        >
          <IconChevronLeft className="h-4 w-4" />
          Back to {lead.title}
        </Link>
      </Reveal>

      <article className="card mx-auto mt-6 max-w-3xl p-6 md:p-10">
        <p className="text-[0.65rem] font-semibold uppercase tracking-[0.22em] text-ink-400">
          Session Tracker · shared document
        </p>
        <h1 className="mt-2 font-display text-3xl text-ink-900">{meetingLabel(meeting)}</h1>
        <p className="mt-2 text-sm text-ink-400">
          {when ?? "No date set"}
          {meeting.attendance
            ? ` · ${ATTENDANCE_LABEL[meeting.attendance]}${meeting.missedReason ? ` (${meeting.missedReason})` : ""}`
            : ""}
        </p>

        <section className="mt-8">
          <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-400">Write-up</h2>
          {writeUp ? (
            <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-ink-900">{writeUp}</p>
          ) : (
            <p className="mt-3 text-sm text-ink-400">No write-up was shared for this session.</p>
          )}
        </section>

        <section className="mt-8">
          <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-400">
            Files shared at this session
          </h2>
          {files.length === 0 ? (
            <p className="mt-3 text-sm text-ink-400">No files were shared at this session.</p>
          ) : (
            <ul className="mt-3 divide-y divide-cocoa-700/8 overflow-hidden rounded-2xl border border-cocoa-700/10">
              {files.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink-900">{d.name}</p>
                    <p className="text-xs text-ink-400">
                      {d.kind.toUpperCase()} · {d.size}
                    </p>
                  </div>
                  <a
                    href={`/api/admin/project-leads/${lead.id}/docs/${d.id}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-maroon-800"
                  >
                    Open
                    <IconArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>
      </article>
    </>
  );
}
