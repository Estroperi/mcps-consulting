import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { ProjectLeads } from "@/lib/db/store";
import { Reveal } from "@/components/ui/Reveal";
import { meetingLabel } from "@/lib/meetings";
import { IconArrowUpRight, IconChevronLeft } from "@/components/icons/Icon";

export const metadata: Metadata = { title: "Session details" };
export const dynamic = "force-dynamic";

/**
 * What was shared at one session, for the customer — "View details" in
 * their project documentation lands here.
 *
 * The accountant's read-only session page, from the customer's side: the
 * write-up once the admin has shared it (before that it is still the
 * consultant's working notes), and the files shared at the session.
 * Guarded to the customer the engagement belongs to, with the same 404
 * for "doesn't exist" and "isn't yours".
 */
export default async function CustomerSessionPage({
  params,
}: {
  params: { id: string; meetingId: string };
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?next=/dashboard/project/${params.id}/sessions/${params.meetingId}`);
  }
  if (user.role === "admin" || user.role === "employee") redirect("/admin");
  if (user.role === "accountant") redirect("/finance");

  const lead = await ProjectLeads.byId(params.id);
  if (!lead || lead.customerEmail.toLowerCase() !== user.email.toLowerCase()) {
    notFound();
  }
  const meeting = lead.meetings.find((m) => m.id === params.meetingId);
  if (!meeting) notFound();

  const files = lead.docs.filter((d) => d.meetingId === meeting.id);
  const writeUp = meeting.minutesLocked
    ? meeting.minutes?.trim() || meeting.aiSummary?.trim()
    : null;
  const when = meeting.scheduledAt
    ? new Date(meeting.scheduledAt).toLocaleString("en-US", {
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
    <section className="container-x py-14">
      <Reveal>
        <Link
          href="/dashboard/project"
          className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-ink-400 transition hover:text-maroon-800"
        >
          <IconChevronLeft className="h-3.5 w-3.5" />
          Back to project and billing
        </Link>
      </Reveal>

      <article className="card mx-auto mt-6 max-w-3xl p-6 md:p-10">
        <p className="text-[0.65rem] font-semibold uppercase tracking-[0.22em] text-ink-400">
          {lead.title}
        </p>
        <h1 className="mt-2 font-display text-3xl text-ink-900">
          {meetingLabel(meeting)}
        </h1>
        <p className="mt-2 text-sm text-ink-400">
          {when ? `${when} PHT` : "No date set"}
          {meeting.attendance
            ? ` · ${meeting.attendance === "present" ? "Attended" : "Missed"}`
            : ""}
        </p>

        <section className="mt-8">
          <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-400">
            Notes from the session
          </h2>
          {writeUp ? (
            <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-ink-900">
              {writeUp}
            </p>
          ) : (
            <p className="mt-3 text-sm text-ink-400">
              No notes were shared for this session.
            </p>
          )}
        </section>

        <section className="mt-8">
          <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-400">
            Files shared at this session
          </h2>
          {files.length === 0 ? (
            <p className="mt-3 text-sm text-ink-400">
              No files were shared at this session.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-cocoa-700/8 overflow-hidden rounded-2xl border border-cocoa-700/10">
              {files.map((d) => (
                <li
                  key={d.id}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink-900">
                      {d.name}
                    </p>
                    <p className="text-xs text-ink-400">
                      {d.kind.toUpperCase()} · {d.size}
                    </p>
                  </div>
                  {d.has_bytes ? (
                    <a
                      href={`/api/admin/project-leads/${lead.id}/docs/${d.id}`}
                      download={d.name}
                      className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-maroon-800"
                    >
                      Download
                      <IconArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  ) : (
                    // A seeded listing with no file behind it.
                    <span className="shrink-0 rounded-full bg-bone-100 px-3 py-1 text-[0.65rem] uppercase tracking-[0.18em] text-ink-400">
                      Sample
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </article>
    </section>
  );
}
