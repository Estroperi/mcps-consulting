import { cn, formatDate } from "@/lib/utils";
import type { ProjectLead } from "@/lib/db/store";
import { computeProgress, deliveryOrder, meetingLabel, meetingTone } from "@/lib/meetings";
import { IconBriefcase, IconArrowUpRight, IconCheck } from "@/components/icons/Icon";

/**
 * The customer's view of an engagement they're part of.
 *
 * Written for the person paying, which changes what leads. The admin
 * console opens with the register — who turned up, what's outstanding.
 * The client opens with what they're getting: how many sessions were
 * agreed, how many have happened, when the next one is, and the files
 * from each. Attendance is shown because it's their record too, but as
 * plain fact rather than as something to act on — the replacement
 * prompt, the missing-document warnings and the audit trail are the
 * firm's business and stay on the firm's side.
 */
export function EngagementCard({ lead }: { lead: ProjectLead }) {
  const progress = computeProgress(lead.meetings, lead.contractedMeetings);
  const hasPlan = lead.contractedMeetings > 0;

  const upcoming = lead.meetings
    .filter((m) => m.scheduledAt && !m.attendance)
    .sort(
      (a, b) =>
        new Date(a.scheduledAt!).getTime() - new Date(b.scheduledAt!).getTime(),
    );
  const next = upcoming[0] ?? null;

  // Only what was actually shared at a session, newest first. Internal
  // paperwork with no meeting behind it isn't the client's to browse.
  const shared = lead.docs
    .filter((d) => d.meetingId)
    .sort(
      (a, b) =>
        new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime(),
    );

  return (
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
          <p className="mt-1.5 max-w-3xl text-sm text-ink-400">{lead.summary}</p>
        </div>

        {hasPlan ? (
          <div className="text-right">
            <p
              className={cn(
                "font-display text-3xl",
                progress.complete ? "text-maroon-800" : "text-ink-900",
              )}
            >
              {progress.percent}%
            </p>
            <p className="text-[0.65rem] uppercase tracking-[0.18em] text-ink-400">
              {progress.present} of {progress.contracted} sessions
            </p>
          </div>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-bone-100 px-3 py-1.5 text-xs font-medium text-cocoa-700">
            <IconBriefcase className="h-3.5 w-3.5" />
            {lead.docs.length} doc{lead.docs.length === 1 ? "" : "s"}
          </span>
        )}
      </div>

      {hasPlan ? (
        <>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-bone-100">
            <div
              style={{ width: `${progress.percent}%` }}
              className={cn(
                "h-full rounded-full transition-all",
                progress.complete ? "bg-maroon-800" : "bg-gold-500",
              )}
            />
          </div>

          {progress.complete ? (
            <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-maroon-800">
              <IconCheck className="h-3.5 w-3.5" />
              Every session in your programme has been delivered.
            </p>
          ) : next ? (
            <p className="mt-2 text-xs text-ink-400">
              Next up — <span className="font-medium text-ink-900">
                {meetingLabel(next)}
              </span>{" "}
              on{" "}
              {new Date(next.scheduledAt!).toLocaleString("en-PH", {
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </p>
          ) : (
            <p className="mt-2 text-xs text-ink-400">
              No session booked yet — your coach will be in touch.
            </p>
          )}

          {/* The register. Shown because the client's own attendance is
              part of why their programme stands where it does. */}
          <ul className="mt-5 space-y-1.5 border-t border-cocoa-700/5 pt-4">
            {deliveryOrder(lead.meetings).map((m) => {
              const tone = meetingTone(m);
              // Only a shared write-up. Unshared minutes are the
              // consultant's working notes, and the act of sharing is
              // what turns them into the client's record.
              const notes = m.minutesLocked ? m.minutes?.trim() : null;

              const row = (
                <>
                  <span
                    className={cn(
                      "inline-block h-1.5 w-1.5 shrink-0 rounded-full",
                      tone === "present"
                        ? "bg-emerald-500"
                        : tone === "no_show"
                          ? "bg-rose-500"
                          : tone === "booked"
                            ? "bg-sky-500"
                            : "bg-cocoa-400/50",
                    )}
                  />
                  <span className="text-ink-900">{meetingLabel(m)}</span>
                  <span className="text-ink-400">
                    {m.scheduledAt
                      ? new Date(m.scheduledAt).toLocaleDateString("en-PH", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })
                      : "Not booked yet"}
                  </span>
                  {m.attendance ? (
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[0.6rem] font-semibold uppercase tracking-[0.14em]",
                        m.attendance === "present"
                          ? "bg-emerald-100 text-emerald-900"
                          : "bg-rose-100 text-rose-900",
                      )}
                    >
                      {m.attendance === "present" ? "Attended" : "Missed"}
                    </span>
                  ) : null}
                </>
              );

              return (
                <li key={m.id} className="text-xs">
                  {notes ? (
                    // <details> rather than a client component: the
                    // dashboard is a server component and one expandable
                    // block is not worth shipping JavaScript for.
                    <details className="group">
                      <summary className="flex cursor-pointer flex-wrap items-center gap-2 marker:text-maroon-800">
                        {row}
                        <span className="text-[0.65rem] text-maroon-800 underline">
                          notes
                        </span>
                      </summary>
                      <div className="ml-3.5 mt-2 whitespace-pre-wrap border-l-2 border-maroon-700/25 py-1 pl-3 text-xs leading-relaxed text-ink-700">
                        {notes}
                      </div>
                    </details>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">{row}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      ) : null}

      {shared.length > 0 ? (
        <div className="mt-5 border-t border-cocoa-700/5 pt-4">
          <p className="text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-ink-400">
            Shared with you
          </p>
          <ul className="mt-2 divide-y divide-cocoa-700/5">
            {shared.slice(0, 5).map((d) => {
              const meeting = lead.meetings.find((m) => m.id === d.meetingId);
              return (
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
                        {meeting ? `${meetingLabel(meeting)} · ` : ""}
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
              );
            })}
          </ul>
        </div>
      ) : null}
    </article>
  );
}
