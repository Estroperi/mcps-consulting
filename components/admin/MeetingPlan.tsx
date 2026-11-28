"use client";

import * as React from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import type { Meeting, MeetingAttendance, ProjectLeadDoc } from "@/lib/db/store";
import {
  ATTENDANCE_LABEL,
  computeProgress,
  deliveryOrder,
  detailState,
  meetingLabel,
  suggestReschedule,
} from "@/lib/meetings";
import { SchedulePopover, SESSION_HOURS, takenHours } from "@/components/admin/ScheduleDrawer";
import { CalendarPopover, hourLabel } from "@/components/ui/CreamCalendar";
import { IconCalendar, IconCheck, IconClose } from "@/components/icons/Icon";
import { formatManila, manilaInstant, manilaYmd } from "@/lib/time/manila";

type Props = {
  leadId: string;
  leadTitle: string;
  contracted: number;
  meetings: Meeting[];
  /**
   * Finance sees the plan but does not run it.
   *
   * The accountant needs the schedule and the progress to bill the
   * engagement correctly, and needs neither the ability to resize the
   * plan nor to say who turned up — those are statements about what the
   * firm agreed and delivered. Same component, because a second
   * read-only copy would drift from this one by the second revision.
   */
  readOnly?: boolean;
  /**
   * The lead's documents. Read-only mode uses them to say, per session,
   * whether anything was shared — the accountant's one question about a
   * session they didn't run.
   */
  docs?: ProjectLeadDoc[];
  /** The project's connected courses — what a held session's code can open. */
  courses?: { id: string; title: string }[];
  /** How many attendees typed each session's code, by meeting id. */
  checkins?: Record<string, number>;
  /**
   * Who typed each session's code, by meeting id, in the order they did
   * (client, 28 November 2026: the code is how the firm knows who was
   * present, so the code pop-up lists them).
   */
  attendees?: Record<string, CodeAttendee[]>;
  /** Everyone on the project's roster, to show who hasn't typed it yet. */
  roster?: { name: string; email: string }[];
};

export type CodeAttendee = { name: string; email: string; at: string };

/**
 * One name for this table on every screen. It started as the admin's
 * "Meeting plan" and the accountant's "Session Tracker"; the client asked
 * for Session Tracker throughout, since both are reading the same record
 * of which sessions happened.
 */
const TITLE = "Session Tracker";

/**
 * What the admin fills in when a session didn't push through: the new
 * date and time of the session that replaces it. Always both — "set the
 * date later" went with the client's list of 11 October 2026.
 */
type MissedDraft = {
  /** The replacement's day, "YYYY-MM-DD" in Manila. */
  date: string;
  hour: number | null;
};

/**
 * The meeting plan, which is also the attendance register and the source
 * of the engagement's progress figure.
 *
 * Attendance is staged rather than saved per click. Marking a register is
 * one pass down a list, and a row that writes the moment it's touched
 * turns a misclick into a permanent record — attendance can't be undone,
 * so it must not be a single accidental click away.
 *
 * Since the client's list of 10 October 2026:
 *   - "Set a schedule first" opens a pop-up calendar beside the button.
 *   - A held session gets a code its attendees type to open the course
 *     used that day; the admin picks that course as they mark it, and
 *     shows the code from its row.
 *   - Why a session didn't push through is written in its no-show
 *     report ("add details"); here it only gets its new date.
 */
export function MeetingPlan({
  leadId,
  leadTitle,
  contracted,
  meetings,
  readOnly = false,
  docs = [],
  courses = [],
  checkins = {},
  attendees = {},
  roster = [],
}: Props) {
  const router = useRouter();
  const [draft, setDraft] = React.useState<Record<string, MeetingAttendance>>({});
  const [missed, setMissed] = React.useState<Record<string, MissedDraft>>({});
  const [heldCourse, setHeldCourse] = React.useState<Record<string, string>>({});
  const [scheduling, setScheduling] = React.useState<{ id: string; rect: DOMRect | null } | null>(null);
  const [codeFor, setCodeFor] = React.useState<string | null>(null);
  /** An older "didn't push through" being rescheduled from the prompt below the table. */
  const [replacing, setReplacing] = React.useState<{ id: string; rect: DOMRect | null } | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const progress = computeProgress(meetings, contracted);
  const pendingCount = Object.keys(draft).length;
  const popMeeting = scheduling ? meetings.find((m) => m.id === scheduling.id) ?? null : null;
  const codeMeeting = codeFor ? meetings.find((m) => m.id === codeFor) ?? null : null;
  const courseTitle = (id: string | null | undefined) =>
    id ? courses.find((c) => c.id === id)?.title ?? "A course" : null;

  /** What's wrong with a staged "didn't push through", if anything. */
  function missedProblem(m: Meeting): string | null {
    const d = missed[m.id];
    const label = meetingLabel(m);
    if (!d || !d.date || d.hour === null) {
      return `Pick the new date and time for the ${label}.`;
    }
    const at = manilaInstant(d.date, `${d.hour}:00`)?.getTime() ?? 0;
    if (at <= Date.now()) return `The new date for the ${label} has to be later than now.`;
    return null;
  }

  async function saveAttendance() {
    // Every staged "didn't push through" needs its new date and time
    // before anything is written — attendance can't be undone.
    for (const [id, a] of Object.entries(draft)) {
      const m = meetings.find((x) => x.id === id);
      const problem = a === "no_show" && m ? missedProblem(m) : null;
      if (problem) {
        setError(problem);
        return;
      }
    }

    setBusy(true);
    setError(null);
    const saved: string[] = [];
    let issued: string | null = null;
    try {
      for (const [meetingId, attendance] of Object.entries(draft)) {
        const d = missed[meetingId];
        const extra =
          attendance === "no_show"
            ? {
                rescheduleAt: d ? `${d.date}T${String(d.hour).padStart(2, "0")}:00:00+08:00` : null,
              }
            : { courseId: heldCourse[meetingId] || null };
        const res = await fetch(
          `/api/admin/project-leads/${leadId}/meetings/${meetingId}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "attendance", attendance, ...extra }),
          },
        );
        const j = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          message?: string;
          code?: string | null;
        };
        if (!res.ok || !j.ok) {
          setError(j.message ?? "Couldn't save attendance. Try again.");
          // What did save is a record now — drop it from the draft so a
          // retry doesn't try to write it twice.
          if (saved.length) {
            setDraft((dr) => Object.fromEntries(Object.entries(dr).filter(([k]) => !saved.includes(k))));
            router.refresh();
          }
          return;
        }
        saved.push(meetingId);
        if (j.code) issued = meetingId;
      }
      setDraft({});
      setMissed({});
      setHeldCourse({});
      router.refresh();
      // A held session's code, shown straight away so it can be read out.
      if (issued) setCodeFor(issued);
    } catch {
      setError("Network error.");
    } finally {
      setBusy(false);
    }
  }

  async function addReplacement(forMeetingId: string, day: string, hour: number) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/project-leads/${leadId}/meetings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add_replacement",
          forMeetingId,
          scheduledAt: `${day}T${String(hour).padStart(2, "0")}:00:00+08:00`,
        }),
      });
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { message?: string };
        setError(j.message ?? "Couldn't add the session.");
        return;
      }
      setReplacing(null);
      router.refresh();
    } catch {
      setError("Network error.");
    } finally {
      setBusy(false);
    }
  }

  if (contracted === 0) {
    // Finance gets told, not asked. Establishing the session count is a
    // statement about what was agreed, and the accountant did not agree
    // it — offering them the form would invite a number nobody signed.
    if (readOnly) {
      return (
        <article className="card h-full p-6 md:p-8">
          <h2 className="font-display text-xl text-ink-900">{TITLE}</h2>
          <p className="mt-1.5 max-w-xl text-sm text-ink-400">
            No session count has been set for {leadTitle} yet. The admin
            establishes it from the contract; until then there is nothing to
            bill against a schedule.
          </p>
        </article>
      );
    }
    return <NoPlanYet leadId={leadId} leadTitle={leadTitle} />;
  }

  // Sessions marked before rescheduling was automatic can still be owed a
  // replacement; the old prompt stays for those.
  const missedWithoutReplacement = meetings.filter(
    (m) =>
      m.attendance === "no_show" &&
      !meetings.some((x) => x.replacesMeetingId === m.id),
  );

  return (
    <article className="card h-full p-6 md:p-7">
      {/* No "Adjust" any more: the contracted count is set once, and a
          session that didn't push through is made good with a replacement
          rather than by changing the number. */}
      <ProgressHeader progress={progress} />

      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-cocoa-700/12 text-left">
              <Th>Meeting</Th>
              <Th>Date</Th>
              <Th>Time</Th>
              <Th center>{ATTENDANCE_LABEL.present}</Th>
              <Th center>{ATTENDANCE_LABEL.no_show}</Th>
              <Th />
            </tr>
          </thead>
          <tbody>
            {deliveryOrder(meetings).map((m) => (
              <React.Fragment key={m.id}>
                <MeetingRow
                  meeting={m}
                  replacement={meetings.find((x) => x.replacesMeetingId === m.id)}
                  draft={draft[m.id]}
                  disabled={busy || readOnly}
                  readOnly={readOnly}
                  shared={m.minutesLocked || docs.some((d) => d.meetingId === m.id)}
                  courseTitle={courseTitle(m.courseId)}
                  checkedIn={checkins[m.id] ?? 0}
                  onSchedule={(rect) => setScheduling({ id: m.id, rect })}
                  onCode={() => setCodeFor(m.id)}
                  onPick={(a) =>
                    setDraft((d) => {
                      // Clicking the same choice again clears it, so a
                      // misclick is recoverable before saving.
                      if (d[m.id] === a) {
                        const { [m.id]: _drop, ...rest } = d;
                        return rest;
                      }
                      if (a === "no_show" && !missed[m.id] && m.scheduledAt) {
                        // The new date is suggested straight away — a week
                        // on, same time — and can be changed.
                        const s = suggestReschedule(m.scheduledAt);
                        setMissed((md) => ({
                          ...md,
                          [m.id]: {
                            date: s.date,
                            hour: SESSION_HOURS.includes(s.hour) ? s.hour : 10,
                          },
                        }));
                      }
                      return { ...d, [m.id]: a };
                    })
                  }
                />
                {draft[m.id] === "no_show" && missed[m.id] ? (
                  <MissedDetails
                    meeting={m}
                    meetings={meetings}
                    value={missed[m.id]}
                    disabled={busy}
                    onChange={(v) => setMissed((md) => ({ ...md, [m.id]: v }))}
                  />
                ) : null}
                {draft[m.id] === "present" ? (
                  <HeldDetails
                    meeting={m}
                    courses={courses}
                    value={heldCourse[m.id] ?? ""}
                    disabled={busy}
                    onChange={(v) => setHeldCourse((hc) => ({ ...hc, [m.id]: v }))}
                  />
                ) : null}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>

      {readOnly ? null : (
      <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
        {error ? (
          <p className="mr-auto text-xs text-maroon-800">{error}</p>
        ) : pendingCount > 0 ? (
          <p className="mr-auto text-xs text-ink-400">
            {pendingCount} unsaved · attendance can&rsquo;t be changed once saved
          </p>
        ) : null}

        <button
          type="button"
          onClick={saveAttendance}
          disabled={busy || pendingCount === 0}
          className={cn(
            "btn-primary",
            (busy || pendingCount === 0) && "pointer-events-none opacity-40",
          )}
        >
          {busy ? "Saving…" : "Save attendance"}
        </button>
      </div>
      )}

      <AnimatePresence>
        {missedWithoutReplacement.length > 0 && !readOnly ? (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-5 overflow-hidden"
          >
            <div className="rounded-2xl border border-maroon-700/30 bg-maroon-50 p-4">
              <p className="text-sm text-ink-900">
                <span className="font-semibold">
                  {missedWithoutReplacement.length === 1
                    ? "A session didn't push through."
                    : `${missedWithoutReplacement.length} sessions didn't push through.`}
                </span>{" "}
                {leadTitle} is contracted for {contracted}, so the client is
                still owed {progress.replacementsNeeded}{" "}
                {progress.replacementsNeeded === 1 ? "session" : "sessions"}.
                Add {missedWithoutReplacement.length === 1 ? "a" : "the"}{" "}
                replacement{missedWithoutReplacement.length === 1 ? "" : "s"} so
                the plan can still reach 100%.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {missedWithoutReplacement.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    disabled={busy}
                    onClick={(e) => setReplacing({ id: m.id, rect: e.currentTarget.getBoundingClientRect() })}
                    className="inline-flex items-center gap-1.5 rounded-full bg-maroon-800 px-3.5 py-1.5 text-xs font-medium text-cream-50 transition hover:bg-maroon-700 disabled:opacity-40"
                  >
                    <IconCalendar className="h-3.5 w-3.5" />
                    Reschedule the {meetingLabel(m)}
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {popMeeting && !readOnly ? (
        <SchedulePopover
          leadId={leadId}
          meeting={popMeeting}
          meetings={meetings}
          anchor={scheduling?.rect ?? null}
          onClose={() => setScheduling(null)}
        />
      ) : null}

      {replacing && !readOnly ? (
        <CalendarPopover
          anchor={replacing.rect}
          onClose={() => setReplacing(null)}
          eyebrow={`Replacement for the ${meetingLabel(meetings.find((x) => x.id === replacing.id) ?? meetings[0])}`}
          label="New date and time"
          value={{ day: null, hour: null }}
          withTime
          minDay={manilaYmd()}
          taken={takenHours(meetings)}
          busy={busy}
          error={error}
          onConfirm={(day, hour) => hour !== null && addReplacement(replacing.id, day, hour)}
        />
      ) : null}

      {codeMeeting && !readOnly ? (
        <CodeDialog
          leadId={leadId}
          meeting={codeMeeting}
          courses={courses}
          checkedIn={checkins[codeMeeting.id] ?? 0}
          attendees={attendees[codeMeeting.id] ?? []}
          roster={roster}
          onClose={() => setCodeFor(null)}
        />
      ) : null}
    </article>
  );
}

/* ─── Progress ───────────────────────────────────────────────────────── */

function ProgressHeader({
  progress,
}: {
  progress: ReturnType<typeof computeProgress>;
}) {
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-xl text-ink-900">{TITLE}</h2>
          <p className="mt-1 text-xs text-ink-400">
            {progress.present} of {progress.contracted} contracted sessions
            held
            {progress.noShows > 0
              ? ` · ${progress.noShows} didn't push through`
              : ""}
            {progress.planned > progress.contracted
              ? ` · ${progress.planned} scheduled`
              : ""}
          </p>
        </div>
        <p
          className={cn(
            "font-display text-3xl",
            progress.complete ? "text-maroon-800" : "text-ink-900",
          )}
        >
          {progress.percent}%
        </p>
      </div>

      <div className="mt-3 h-2 overflow-hidden rounded-full bg-bone-100">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${progress.percent}%` }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className={cn(
            "h-full rounded-full",
            progress.complete ? "bg-maroon-800" : "bg-gold-500",
          )}
        />
      </div>

      {progress.complete ? (
        <p className="mt-2 text-xs font-medium text-maroon-800">
          Every contracted session has been delivered.
        </p>
      ) : null}
    </div>
  );
}

/* ─── Rows ───────────────────────────────────────────────────────────── */

function MeetingRow({
  meeting,
  replacement,
  draft,
  disabled,
  readOnly,
  shared = false,
  courseTitle,
  checkedIn,
  onPick,
  onSchedule,
  onCode,
}: {
  meeting: Meeting;
  /** The session standing in for this one, when it didn't push through. */
  replacement?: Meeting;
  draft?: MeetingAttendance;
  disabled: boolean;
  readOnly?: boolean;
  /** Something was shared at this session — a sent write-up or a file. */
  shared?: boolean;
  /** The course a held session's code opens; null for all of them. */
  courseTitle: string | null;
  checkedIn: number;
  onPick: (a: MeetingAttendance) => void;
  /** Open the pop-up calendar for this session, against the clicked button. */
  onSchedule: (rect: DOMRect | null) => void;
  /** Show the session's code. */
  onCode: () => void;
}) {
  const locked = Boolean(meeting.attendanceMarkedAt);
  const booked = Boolean(meeting.scheduledAt);
  const detail = detailState(meeting);
  const staged = draft !== undefined;

  const when = meeting.scheduledAt ? new Date(meeting.scheduledAt) : null;
  const dateText = when
    ? when.toLocaleDateString("en-PH", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "Asia/Manila",
      })
    : null;

  return (
    <tr className={cn("border-b border-cocoa-700/8 last:border-0", staged && "border-b-0")}>
      <td className="py-3 pr-4 align-top">
        <p className="font-medium text-ink-900">{meetingLabel(meeting)}</p>
        {meeting.replacesMeetingId ? (
          <p className="mt-0.5 text-[0.72rem] uppercase tracking-[0.08em] text-ink-400">
            Rescheduled session
          </p>
        ) : null}
        {/* Didn't push through: where it went. */}
        {meeting.attendance === "no_show" && replacement ? (
          <p className="mt-1 text-[0.7rem] text-maroon-800">
            {replacement.scheduledAt
              ? `Rescheduled to ${formatManila(replacement.scheduledAt, {
                  month: "short",
                  day: "numeric",
                })}, ${formatManila(replacement.scheduledAt, {
                  hour: "numeric",
                  minute: "2-digit",
                })}`
              : "Rescheduled — new date not set yet"}
          </p>
        ) : null}
        {/* Held: its code, for the attendees' course. */}
        {meeting.attendance === "present" && !readOnly ? (
          meeting.accessCode ? (
            <button
              type="button"
              onClick={onCode}
              className="mt-1 inline-flex max-w-full items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[0.72rem] text-emerald-900 ring-1 ring-emerald-600/20 transition hover:ring-emerald-600/50"
              title="Show the code"
            >
              <span className="font-mono font-bold tracking-[0.12em]">{meeting.accessCode}</span>
              <span className="truncate text-emerald-800/80">
                · {courseTitle ?? "synchronous courses"} · {checkedIn} checked in
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onCode}
              className="mt-1 text-[0.72rem] font-medium text-maroon-800 underline"
            >
              Issue a course code
            </button>
          )
        ) : null}
      </td>

      <td className="whitespace-nowrap py-3 pr-4 align-top text-ink-700">
        {dateText ? (
          !locked && !readOnly ? (
            // Still movable until it's been marked — the same pop-up.
            <button
              type="button"
              onClick={(e) => onSchedule(e.currentTarget.getBoundingClientRect())}
              disabled={disabled}
              title="Change the schedule"
              className="text-left underline decoration-cocoa-700/30 decoration-dotted underline-offset-4 transition hover:text-maroon-800 hover:decoration-maroon-700"
            >
              {dateText}
            </button>
          ) : (
            dateText
          )
        ) : (
          <span className="text-ink-400">—</span>
        )}
      </td>
      <td className="whitespace-nowrap py-3 pr-4 align-top text-ink-700">
        {when
          ? when.toLocaleTimeString("en-PH", {
              hour: "numeric",
              minute: "2-digit",
              timeZone: "Asia/Manila",
            })
          : <span className="text-ink-400">—</span>}
      </td>

      <AttendanceCell
        value="present"
        meeting={meeting}
        draft={draft}
        locked={locked}
        booked={booked}
        disabled={disabled}
        onPick={onPick}
      />
      <AttendanceCell
        value="no_show"
        meeting={meeting}
        draft={draft}
        locked={locked}
        booked={booked}
        disabled={disabled}
        onPick={onPick}
      />

      <td className="py-3 text-right align-top">
        {/* The accountant sees one of two things and nothing else: a
            session either has a shared document to look at, or it
            doesn't. "Set a schedule", "mark attendance", "not written up"
            are instructions for the admin, who runs the sessions — shown
            to the accountant they read as jobs the accountant can't do. */}
        {readOnly ? (
          shared ? (
            <Link
              href={`/finance/project-leads/${meeting.leadId}/sessions/${meeting.id}`}
              className="text-xs text-maroon-800 underline transition hover:text-maroon-700"
            >
              View shared document
            </Link>
          ) : (
            <span className="text-xs text-ink-400">No shared document</span>
          )
        ) : !booked ? (
          // Clickable: a pop-up calendar opens beside it, for this one
          // session (client, 9 and 10 October 2026).
          <button
            type="button"
            onClick={(e) => onSchedule(e.currentTarget.getBoundingClientRect())}
            disabled={disabled}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-maroon-700/30 bg-maroon-50 px-3 py-1 text-xs font-medium text-maroon-800 transition hover:border-maroon-700 hover:bg-maroon-100 disabled:opacity-40"
          >
            <IconCalendar className="h-3.5 w-3.5" />
            Set a schedule first
          </button>
        ) : detail.open ? (
          <Link
            href={`/admin/project-leads/${meeting.leadId}/meetings/${meeting.id}`}
            className="text-xs text-maroon-800 underline transition hover:text-maroon-700"
          >
            {detail.mode === "add" ? "add details" : "view details"}
          </Link>
        ) : (
          <span className="text-xs text-ink-400" title={detail.reason}>
            {detail.reason}
          </span>
        )}
      </td>
    </tr>
  );
}

/**
 * Under a session staged as "didn't push through": the date and time of
 * the session that replaces it — suggested a week on, at the same hour —
 * picked on the same pop-up calendar as "Set a schedule first" (client,
 * 11 October 2026). The replacement is made for this session when the
 * attendance is saved. Why it didn't push through goes in its no-show
 * report, under "add details".
 */
function MissedDetails({
  meeting,
  meetings,
  value,
  disabled,
  onChange,
}: {
  meeting: Meeting;
  meetings: Meeting[];
  value: MissedDraft;
  disabled: boolean;
  onChange: (v: MissedDraft) => void;
}) {
  const [anchor, setAnchor] = React.useState<DOMRect | null>(null);
  const [open, setOpen] = React.useState(false);
  const taken = React.useMemo(() => takenHours(meetings, meeting.id), [meetings, meeting.id]);
  const picked = value.date && value.hour !== null;
  return (
    <tr className="border-b border-cocoa-700/8">
      <td colSpan={6} className="pb-4">
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-cocoa-700/15 bg-bone-50 p-4">
          <p className="text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-ink-400">
            {meetingLabel(meeting)} rescheduled to
          </p>
          <button
            type="button"
            disabled={disabled}
            onClick={(e) => {
              setAnchor(e.currentTarget.getBoundingClientRect());
              setOpen(true);
            }}
            className={cn(
              "inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm transition disabled:opacity-40",
              picked
                ? "border-maroon-700/30 bg-cream-50 text-ink-900 hover:border-maroon-700"
                : "border-maroon-700/30 bg-maroon-50 text-maroon-800 hover:border-maroon-700",
            )}
          >
            <IconCalendar className="h-3.5 w-3.5 text-maroon-800" />
            {picked
              ? `${formatManila(manilaInstant(value.date) ?? value.date, { weekday: "short", month: "short", day: "numeric", year: "numeric" })} · ${hourLabel(value.hour!)}`
              : "Pick the new date and time"}
          </button>
          <p className="w-full text-[0.72rem] text-ink-400">
            Suggested a week on, at the same time — click to change it. The new session is made as
            the replacement for the {meetingLabel(meeting)}. The reasons go in its no-show report —
            open &ldquo;add details&rdquo; once saved.
          </p>
        </div>
        {open ? (
          <CalendarPopover
            anchor={anchor}
            onClose={() => setOpen(false)}
            eyebrow={`Replacement for the ${meetingLabel(meeting)}`}
            label={`New date for the ${meetingLabel(meeting)}`}
            value={{ day: value.date || null, hour: value.hour }}
            withTime
            minDay={manilaYmd()}
            taken={taken}
            onConfirm={(day, hour) => {
              onChange({ date: day, hour });
              setOpen(false);
            }}
            onClear={() => onChange({ date: "", hour: null })}
          />
        ) : null}
      </td>
    </tr>
  );
}

/** Under a session staged as held: which course its code opens. */
function HeldDetails({
  meeting,
  courses,
  value,
  disabled,
  onChange,
}: {
  meeting: Meeting;
  courses: { id: string; title: string }[];
  value: string;
  disabled: boolean;
  onChange: (v: string) => void;
}) {
  return (
    <tr className="border-b border-cocoa-700/8">
      <td colSpan={6} className="pb-4">
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-emerald-600/20 bg-emerald-50/50 p-4">
          <label className="text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-ink-400" htmlFor={`course-${meeting.id}`}>
            Course used in the {meetingLabel(meeting)}
          </label>
          <select
            id={`course-${meeting.id}`}
            value={value}
            disabled={disabled}
            onChange={(e) => onChange(e.target.value)}
            className="rounded-full border border-cocoa-700/15 bg-white px-4 py-1.5 text-sm outline-none focus:border-maroon-700"
          >
            <option value="">{courses.length ? "All of this project's synchronous courses" : "No synchronous course connected — the code records attendance only"}</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
          <p className="w-full text-[0.72rem] text-ink-400">
            Saving issues a code. Show it to the attendees — typing it opens the course and records
            their attendance.
          </p>
        </div>
      </td>
    </tr>
  );
}

/**
 * A held session's code, large enough to put on a screen in the room,
 * with the course it opens (changeable) and how many have typed it. A
 * session held before codes existed gets one here.
 */
function CodeDialog({
  leadId,
  meeting,
  courses,
  checkedIn,
  attendees,
  roster,
  onClose,
}: {
  leadId: string;
  meeting: Meeting;
  courses: { id: string; title: string }[];
  checkedIn: number;
  attendees: CodeAttendee[];
  roster: { name: string; email: string }[];
  onClose: () => void;
}) {
  const router = useRouter();
  const [course, setCourse] = React.useState(meeting.courseId ?? "");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [mounted, setMounted] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const changed = (meeting.courseId ?? "") !== course;

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/project-leads/${leadId}/meetings/${meeting.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "code", courseId: course || null }),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string };
      if (!res.ok || !j.ok) {
        setError(j.message ?? "Couldn't save that.");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error.");
    } finally {
      setBusy(false);
    }
  }

  if (!mounted) return null;
  return createPortal(
    <div className="fixed inset-0 z-[70] grid place-items-center bg-ink-900/50 p-4 backdrop-blur-sm" onMouseDown={onClose}>
      <motion.div
        role="dialog"
        aria-label={`Code for the ${meetingLabel(meeting)}`}
        onMouseDown={(e) => e.stopPropagation()}
        initial={{ opacity: 0, y: 12, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        className="w-full max-w-md rounded-3xl border border-cocoa-700/10 bg-cream-50 p-6 text-center shadow-2xl max-h-[calc(100dvh-2rem)] overflow-y-auto"
      >
        <div className="flex items-start justify-between">
          <p className="text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-maroon-800">
            {meetingLabel(meeting)} · course code
          </p>
          <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 -mt-2 rounded-full p-2 text-ink-400 hover:bg-bone-100">
            <IconClose className="h-4 w-4" />
          </button>
        </div>

        {meeting.accessCode ? (
          <>
            <p className="mt-4 select-all font-mono text-5xl font-bold tracking-[0.1em] text-ink-900">
              {meeting.accessCode}
            </p>
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(meeting.accessCode!);
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1600);
                } catch {
                  /* nothing to copy into */
                }
              }}
              className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-maroon-800"
            >
              {copied ? (
                <>
                  <IconCheck className="h-3.5 w-3.5" /> Copied
                </>
              ) : (
                "Copy"
              )}
            </button>
            <p className="mt-3 text-sm text-ink-400">
              Attendees open the course in their Learning Hub and type this code. Typing it is how
              they are marked present.
            </p>
            {meeting.attendanceMarkedBy ? (
              <p className="mt-2 text-xs text-ink-400">
                Issued by <span className="font-semibold text-ink-900">{meeting.attendanceMarkedBy}</span>
                {meeting.attendanceMarkedAt
                  ? ` · ${formatManila(meeting.attendanceMarkedAt, { month: "short", day: "numeric", year: "numeric" })}`
                  : ""}
              </p>
            ) : null}
            <CodeAttendance attendees={attendees} roster={roster} checkedIn={checkedIn} />
          </>
        ) : (
          <p className="mt-4 text-sm text-ink-400">
            This session was held before course codes existed. Pick the course it used and issue its
            code.
          </p>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2 border-t border-cocoa-700/10 pt-4">
          <select
            value={course}
            onChange={(e) => setCourse(e.target.value)}
            aria-label="Course the code opens"
            className="rounded-full border border-cocoa-700/15 bg-white px-4 py-2 text-sm outline-none focus:border-maroon-700"
          >
            <option value="">All of this project&rsquo;s synchronous courses</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
          {!meeting.accessCode || changed ? (
            <button
              type="button"
              onClick={save}
              disabled={busy}
              className="rounded-full bg-maroon-800 px-4 py-2 text-xs font-semibold text-cream-50 transition hover:bg-maroon-700 disabled:opacity-50"
            >
              {busy ? "Saving…" : meeting.accessCode ? "Save course" : "Issue code"}
            </button>
          ) : null}
        </div>
        {error ? <p className="mt-2 text-xs text-maroon-800">{error}</p> : null}
      </motion.div>
    </div>,
    document.body,
  );
}

function AttendanceCell({
  value,
  meeting,
  draft,
  locked,
  booked,
  disabled,
  onPick,
}: {
  value: MeetingAttendance;
  meeting: Meeting;
  draft?: MeetingAttendance;
  locked: boolean;
  booked: boolean;
  disabled: boolean;
  onPick: (a: MeetingAttendance) => void;
}) {
  const saved = meeting.attendance === value;
  const staged = draft === value;
  const tone = value === "present" ? "maroon" : "cocoa";

  return (
    <td className="py-3 text-center align-top">
      <button
        type="button"
        role="radio"
        aria-checked={saved || staged}
        aria-label={`${meetingLabel(meeting)} — ${ATTENDANCE_LABEL[value].toLowerCase()}`}
        disabled={locked || !booked || disabled}
        onClick={() => onPick(value)}
        className={cn(
          "mx-auto flex h-5 w-5 items-center justify-center rounded-full border-2 transition",
          saved
            ? tone === "maroon"
              ? "border-maroon-800 bg-maroon-800"
              : "border-cocoa-700 bg-cocoa-700"
            : staged
              ? "border-gold-500 bg-gold-500/40"
              : "border-cocoa-700/30 bg-transparent",
          locked || !booked
            ? "cursor-not-allowed opacity-40"
            : "hover:border-maroon-700",
        )}
        title={
          locked
            ? `Recorded by ${meeting.attendanceMarkedBy ?? "staff"} — can't be changed`
            : !booked
              ? "Set a schedule first"
              : undefined
        }
      >
        {saved ? <span className="h-1.5 w-1.5 rounded-full bg-cream-50" /> : null}
      </button>
    </td>
  );
}

function Th({
  children,
  center,
}: {
  children?: React.ReactNode;
  center?: boolean;
}) {
  return (
    <th
      className={cn(
        "pb-2 text-[0.72rem] font-semibold uppercase tracking-[0.1em] text-ink-400",
        center && "text-center",
      )}
    >
      {children}
    </th>
  );
}

/* ─── No plan yet ────────────────────────────────────────────────────── */

/**
 * Shown when nobody has established how many sessions were contracted.
 *
 * Deliberately not defaulted to a number. The count is the denominator of
 * every percentage on the page — guessing it would make the progress bar
 * confidently wrong, which is worse than an empty one.
 */
function NoPlanYet({ leadId, leadTitle }: { leadId: string; leadTitle: string }) {
  const router = useRouter();
  const [count, setCount] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function save() {
    const n = Number(count);
    if (!Number.isInteger(n) || n < 1 || n > 200) {
      setError("Enter a whole number between 1 and 200.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/project-leads/${leadId}/meetings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "set_plan", count: n }),
      });
      if (!res.ok) {
        setError("Couldn't save the plan.");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="card p-6 md:p-8">
      <h2 className="font-display text-xl text-ink-900">{TITLE}</h2>
      <p className="mt-1.5 max-w-xl text-sm text-ink-400">
        No session count has been set for {leadTitle} yet. Enter how many the
        contract bought — progress and attendance are both measured against it.
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <input
          type="number"
          min={1}
          max={200}
          value={count}
          onChange={(e) => setCount(e.target.value)}
          placeholder="e.g. 10"
          className="w-28 rounded-full border border-cocoa-700/20 bg-bone-50 px-4 py-2 text-sm text-ink-900 outline-none transition focus:border-maroon-700"
        />
        <button
          type="button"
          onClick={save}
          disabled={busy}
          className="btn-primary disabled:opacity-40"
        >
          {busy ? "Creating…" : "Create the plan"}
        </button>
      </div>

      {error ? <p className="mt-3 text-xs text-maroon-800">{error}</p> : null}

      <p className="mt-4 text-xs italic text-ink-400">
        Reading the count out of the contract automatically comes with the AI
        pass — for now it&rsquo;s entered by hand.
      </p>
    </article>
  );
}

/**
 * Who entered a session's code, and who on the roster hasn't yet. The
 * code exists so the firm knows who was present (client, 28 November
 * 2026), so the list sits under the code itself.
 */
function CodeAttendance({
  attendees,
  roster,
  checkedIn,
}: {
  attendees: CodeAttendee[];
  roster: { name: string; email: string }[];
  checkedIn: number;
}) {
  const typed = new Set(attendees.map((a) => a.email.toLowerCase()));
  const notYet = roster.filter((p) => !typed.has(p.email.toLowerCase()));
  const total = Math.max(roster.length, checkedIn);
  return (
    <div className="mt-4 rounded-2xl border border-cocoa-700/10 bg-white p-4 text-left">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-[0.72rem] font-semibold uppercase tracking-[0.1em] text-maroon-800">
          Entered the code · present
        </p>
        <p className="text-sm tabular-nums text-ink-900">
          <span className="font-semibold">{checkedIn}</span>
          {total > 0 ? <span className="text-ink-400"> / {total}</span> : null}
        </p>
      </div>
      {attendees.length === 0 ? (
        <p className="mt-2 text-xs text-ink-400">No one has entered the code yet.</p>
      ) : (
        <ol className="mt-2 max-h-48 space-y-1 overflow-y-auto">
          {attendees.map((a, i) => (
            <li key={a.email} className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
              <span className="min-w-0 truncate text-ink-900">
                <span className="mr-1.5 text-xs tabular-nums text-ink-400">{i + 1}.</span>
                {a.name}
              </span>
              <span className="text-xs text-ink-400">
                {formatManila(a.at, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
              </span>
            </li>
          ))}
        </ol>
      )}
      {notYet.length > 0 ? (
        <p className="mt-3 border-t border-cocoa-700/10 pt-2 text-xs text-ink-400">
          <span className="font-semibold text-ink-900">Not entered yet:</span>{" "}
          {notYet.map((p) => p.name).join(", ")}
        </p>
      ) : null}
    </div>
  );
}
