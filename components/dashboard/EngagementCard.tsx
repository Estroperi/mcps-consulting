import Link from "next/link";
import { cn } from "@/lib/utils";
import type { Meeting, ProjectLead } from "@/lib/db/store";
import { computeProgress, deliveryOrder, meetingLabel, meetingTone } from "@/lib/meetings";
import { IconBriefcase, IconCheck } from "@/components/icons/Icon";

/** What each session's status reads as, and its colour. */
const STATUS: Record<
  ReturnType<typeof meetingTone>,
  { label: string; tone: string }
> = {
  present: { label: "Attended", tone: "bg-emerald-100 text-emerald-900" },
  no_show: { label: "Missed", tone: "bg-rose-100 text-rose-900" },
  booked: { label: "Booked", tone: "bg-sky-100 text-sky-900" },
  unscheduled: { label: "Not booked yet", tone: "bg-bone-100 text-cocoa-700" },
};

/**
 * The customer's view of an engagement they're part of.
 *
 * Written for the person paying, which changes what leads. The admin
 * console opens with the register — who turned up, what's outstanding.
 * The client opens with what they're getting: how many sessions were
 * agreed, how many have happened, when the next one is, and what was
 * shared at each. Attendance is shown because it's their record too, but
 * as plain fact rather than as something to act on — the replacement
 * prompt, the missing-document warnings and the audit trail are the
 * firm's business and stay on the firm's side.
 *
 * The sessions are a table rather than a list, so the columns line up:
 * the meeting, its date, its status in words and colour, and either a
 * way into what was shared at it or a plain "No details yet" — the
 * accountant's read-only Session Tracker, from the customer's side.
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

  // Something was shared at a session once its write-up has been sent
  // or a file was attached to it. Paperwork with no session behind it,
  // the contract included, isn't the client's to browse here.
  const sharedAt = (m: Meeting) =>
    m.minutesLocked || lead.docs.some((d) => d.meetingId === m.id);

  return (
    <article className="card p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "rounded-full px-2.5 py-0.5 text-[0.7rem] font-bold uppercase tracking-[0.1em]",
                lead.status === "active"
                  ? "bg-maroon-50 text-maroon-800"
                  : "bg-bone-100 text-cocoa-700",
              )}
            >
              {lead.status}
            </span>
            <span className="text-[0.72rem] uppercase tracking-[0.1em] text-ink-400">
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
            <p className="text-[0.72rem] uppercase tracking-[0.1em] text-ink-400">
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
                timeZone: "Asia/Manila",
              })}
            </p>
          ) : (
            <p className="mt-2 text-xs text-ink-400">
              No session booked yet — your coach will be in touch.
            </p>
          )}

          {/* The register. Shown because the client's own attendance is
              part of why their programme stands where it does. */}
          <div className="mt-5 overflow-x-auto border-t border-cocoa-700/5 pt-3">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-cocoa-700/12 text-left">
                  <Th>Meeting</Th>
                  <Th wide>Date</Th>
                  <Th>Status</Th>
                  <Th right wide>Details</Th>
                </tr>
              </thead>
              <tbody>
                {deliveryOrder(lead.meetings).map((m) => {
                  const status = STATUS[meetingTone(m)];
                  const date = m.scheduledAt
                    ? new Date(m.scheduledAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                        timeZone: "Asia/Manila",
                      })
                    : null;
                  const details = sharedAt(m) ? (
                    <Link
                      href={`/dashboard/project/${lead.id}/sessions/${m.id}`}
                      className="inline-flex min-h-[24px] items-center whitespace-nowrap text-xs text-maroon-800 underline transition hover:text-maroon-700"
                    >
                      View details
                    </Link>
                  ) : (
                    <span className="whitespace-nowrap text-xs text-ink-400">
                      No details yet
                    </span>
                  );
                  return (
                    <tr key={m.id} className="border-b border-cocoa-700/8 last:border-0">
                      <td className="py-3 pr-4">
                        <p className="font-medium text-ink-900">{meetingLabel(m)}</p>
                        {/* On a phone the date rides under the name, so the
                            status and details columns still fit. */}
                        <p className="mt-0.5 text-xs text-ink-400 sm:hidden">
                          {date ?? "No date yet"}
                        </p>
                        {m.replacesMeetingId ? (
                          <p className="mt-0.5 text-[0.72rem] uppercase tracking-[0.08em] text-ink-400">
                            Replacement
                          </p>
                        ) : null}
                      </td>
                      <td className="hidden py-3 pr-4 text-ink-700 sm:table-cell">
                        {date ?? <span className="text-ink-400">—</span>}
                      </td>
                      <td className="py-3 sm:pr-4">
                        <span
                          className={cn(
                            "inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-[0.7rem] font-semibold uppercase tracking-[0.12em]",
                            status.tone,
                          )}
                        >
                          {status.label}
                        </span>
                        {/* On a phone the details sit under the status. */}
                        <div className="mt-1.5 sm:hidden">{details}</div>
                      </td>
                      <td className="hidden py-3 text-right sm:table-cell">
                        {details}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
    </article>
  );
}

function Th({
  children,
  right,
  wide,
}: {
  children: React.ReactNode;
  right?: boolean;
  /** Only from the small breakpoint up. */
  wide?: boolean;
}) {
  return (
    <th
      className={cn(
        "pb-2 pr-4 text-[0.72rem] font-semibold uppercase tracking-[0.1em] text-ink-400 last:pr-0",
        right && "text-right",
        wide && "hidden sm:table-cell",
      )}
    >
      {children}
    </th>
  );
}
