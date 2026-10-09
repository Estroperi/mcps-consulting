"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import type { Meeting, MeetingAttendance, ProjectLeadDoc } from "@/lib/db/store";
import {
  ATTENDANCE_LABEL,
  MISSED_REASONS,
  OTHER_REASON,
  computeProgress,
  deliveryOrder,
  detailState,
  meetingLabel,
  missedReasonText,
  requiredNextBooking,
  suggestReschedule,
} from "@/lib/meetings";
import { ScheduleDrawer, SESSION_HOURS, hourLabel } from "@/components/admin/ScheduleDrawer";
import { IconCalendar } from "@/components/icons/Icon";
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
};

/**
 * One name for this table on every screen. It started as the admin's
 * "Meeting plan" and the accountant's "Session Tracker"; the client asked
 * for Session Tracker throughout, since both are reading the same record
 * of which sessions happened.
 */
const TITLE = "Session Tracker";

/**
 * The meeting plan, which is also the attendance register and the source
 * of the engagement's progress figure.
 *
 * Attendance is staged rather than saved per click. Marking a register is
 * one pass down a list, and a row that writes the moment it's touched
 * turns a misclick into a permanent record — attendance can't be undone,
 * so it must not be a single accidental click away.
 */
/** What the admin fills in when a session didn't push through. */
type MissedDraft = {
  /** One of MISSED_REASONS. */
  reason: string;
  /** The admin's words, when the reason is Others. */
  other: string;
  /** The replacement's day, "YYYY-MM-DD" in Manila. */
  date: string;
  hour: number | null;
  /** No date agreed yet — the replacement is made unscheduled. */
  later: boolean;
};

export function MeetingPlan({
  leadId,
  leadTitle,
  contracted,
  meetings,
  readOnly = false,
  docs = [],
}: Props) {
  const router = useRouter();
  const [draft, setDraft] = React.useState<Record<string, MeetingAttendance>>({});
  const [missed, setMissed] = React.useState<Record<string, MissedDraft>>({});
  const [scheduling, setScheduling] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const progress = computeProgress(meetings, contracted);
  const mustBook = requiredNextBooking(meetings);
  const pendingCount = Object.keys(draft).length;
  const drawerMeeting = scheduling ? meetings.find((m) => m.id === scheduling) ?? null : null;

  /** What's wrong with a staged "didn't push through", if anything. */
  function missedProblem(m: Meeting): string | null {
    const d = missed[m.id];
    const label = meetingLabel(m);
    if (!d?.reason) return `Pick why the ${label} didn't push through.`;
    if (d.reason === OTHER_REASON && d.other.trim().length < 2) {
      return `Describe why the ${label} didn't push through.`;
    }
    if (!d.later) {
      if (!d.date || d.hour === null) {
        return `Pick the new date and time for the ${label}, or tick "Set the new date later".`;
      }
      const at = manilaInstant(d.date, `${d.hour}:00`)?.getTime() ?? 0;
      if (at <= Date.now()) return `The new date for the ${label} has to be later than now.`;
    }
    return null;
  }

  async function saveAttendance() {
    // Every staged "didn't push through" needs its reason and its new date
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
    try {
      for (const [meetingId, attendance] of Object.entries(draft)) {
        const d = missed[meetingId];
        const extra =
          attendance === "no_show" && d
            ? {
                reason: missedReasonText(d.reason, d.other),
                rescheduleAt: d.later
                  ? null
                  : `${d.date}T${String(d.hour).padStart(2, "0")}:00:00+08:00`,
              }
            : {};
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
      }
      setDraft({});
      setMissed({});
      router.refresh();
    } catch {
      setError("Network error.");
    } finally {
      setBusy(false);
    }
  }

  async function addReplacement(forMeetingId: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/project-leads/${leadId}/meetings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "add_replacement", forMeetingId }),
      });
      if (!res.ok) {
        setError("Couldn't add the session.");
        return;
      }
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
        <article className="card p-6 md:p-8">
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

  // Sessions marked before reasons and automatic rescheduling existed can
  // still be owed a replacement; the old prompt stays for those.
  const missedWithoutReplacement = meetings.filter(
    (m) =>
      m.attendance === "no_show" &&
      !meetings.some((x) => x.replacesMeetingId === m.id),
  );

  return (
    <article className="card p-6 md:p-8">
      {/* No "Adjust" any more: the contracted count is set once, and a
          session that didn't push through is made good with a replacement
          rather than by changing the number. */}
      <ProgressHeader progress={progress} />

      <div className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[680px] border-collapse text-sm">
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
                  onSchedule={() => setScheduling(m.id)}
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
                            reason: "",
                            other: "",
                            date: s.date,
                            hour: SESSION_HOURS.includes(s.hour) ? s.hour : 10,
                            later: false,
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
                    value={missed[m.id]}
                    disabled={busy}
                    onChange={(v) => setMissed((md) => ({ ...md, [m.id]: v }))}
                  />
                ) : null}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>

      {mustBook && !readOnly ? (
        <p className="mt-4 text-xs text-ink-400">
          <span className="font-semibold text-ink-900">
            {meetingLabel(mustBook)}
          </span>{" "}
          has no date yet — it&rsquo;s the next one the client is waiting on.{" "}
          <button
            type="button"
            onClick={() => setScheduling(mustBook.id)}
            className="font-medium text-maroon-800 underline"
          >
            Set a schedule
          </button>
        </p>
      ) : null}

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
                    onClick={() => addReplacement(m.id)}
                    className="rounded-full bg-maroon-800 px-3.5 py-1.5 text-xs font-medium text-cream-50 transition hover:bg-maroon-700 disabled:opacity-40"
                  >
                    Add replacement for {meetingLabel(m)}
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {drawerMeeting && !readOnly ? (
        <ScheduleDrawer
          leadId={leadId}
          meeting={drawerMeeting}
          meetings={meetings}
          onClose={() => setScheduling(null)}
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
  onPick,
  onSchedule,
}: {
  meeting: Meeting;
  /** The session standing in for this one, when it didn't push through. */
  replacement?: Meeting;
  draft?: MeetingAttendance;
  disabled: boolean;
  readOnly?: boolean;
  /** Something was shared at this session — a sent write-up or a file. */
  shared?: boolean;
  onPick: (a: MeetingAttendance) => void;
  /** Open the side calendar for this session. */
  onSchedule: () => void;
}) {
  const locked = Boolean(meeting.attendanceMarkedAt);
  const booked = Boolean(meeting.scheduledAt);
  const detail = detailState(meeting);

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
    <tr className={cn("border-b border-cocoa-700/8 last:border-0", draft === "no_show" && "border-b-0")}>
      <td className="py-3 pr-4 align-top">
        <p className="font-medium text-ink-900">{meetingLabel(meeting)}</p>
        {meeting.replacesMeetingId ? (
          <p className="mt-0.5 text-[0.65rem] uppercase tracking-[0.14em] text-ink-400">
            Rescheduled session
          </p>
        ) : null}
        {/* Didn't push through: why, and where it went. */}
        {meeting.attendance === "no_show" ? (
          <div className="mt-1 space-y-0.5 text-[0.7rem]">
            {meeting.missedReason ? (
              <p className="text-[0.7rem] text-cocoa-700">{meeting.missedReason}</p>
            ) : null}
            {replacement ? (
              <p className="text-[0.7rem] text-maroon-800">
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
          </div>
        ) : null}
      </td>

      <td className="py-3 pr-4 align-top text-ink-700">
        {dateText ? (
          !locked && !readOnly ? (
            // Still movable until it's been marked — the same side calendar.
            <button
              type="button"
              onClick={onSchedule}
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
      <td className="py-3 pr-4 align-top text-ink-700">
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
          // Clickable (client, 9 October 2026): opens the side calendar
          // for this one session.
          <button
            type="button"
            onClick={onSchedule}
            disabled={disabled}
            className="inline-flex items-center gap-1.5 rounded-full border border-maroon-700/30 bg-maroon-50 px-3 py-1 text-xs font-medium text-maroon-800 transition hover:border-maroon-700 hover:bg-maroon-100 disabled:opacity-40"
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
 * Under a session staged as "didn't push through": why, from the list,
 * and its new date — suggested a week on, changeable, or left for later.
 */
function MissedDetails({
  meeting,
  value,
  disabled,
  onChange,
}: {
  meeting: Meeting;
  value: MissedDraft;
  disabled: boolean;
  onChange: (v: MissedDraft) => void;
}) {
  const todayKey = manilaYmd();
  return (
    <tr className="border-b border-cocoa-700/8">
      <td colSpan={6} className="pb-4">
        <div className="rounded-2xl border border-cocoa-700/15 bg-bone-50 p-4">
          <p className="text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-ink-400">
            Why didn&rsquo;t the {meetingLabel(meeting)} push through?
          </p>
          <div role="radiogroup" className="mt-2 flex flex-wrap gap-1.5">
            {MISSED_REASONS.map((r) => {
              const on = value.reason === r;
              return (
                <button
                  key={r}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  disabled={disabled}
                  onClick={() => onChange({ ...value, reason: on ? "" : r })}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs transition",
                    on
                      ? "border-cocoa-900 bg-cocoa-900 text-cream-50"
                      : "border-cocoa-700/20 bg-white text-cocoa-700 hover:border-maroon-700/40",
                    r === OTHER_REASON && !on && "border-dashed",
                  )}
                >
                  {r}
                </button>
              );
            })}
          </div>
          {value.reason === OTHER_REASON ? (
            <input
              type="text"
              value={value.other}
              maxLength={250}
              disabled={disabled}
              onChange={(e) => onChange({ ...value, other: e.target.value })}
              placeholder="Say what happened"
              className="mt-2 w-full rounded-2xl border border-cocoa-700/15 bg-white px-4 py-2 text-sm outline-none focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10"
            />
          ) : null}

          <div className="mt-4 flex flex-wrap items-end gap-3">
            <div>
              <p className="text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-ink-400">
                Rescheduled to
              </p>
              <div className="mt-1.5 flex flex-wrap gap-2">
                <input
                  type="date"
                  value={value.date}
                  min={todayKey}
                  disabled={disabled || value.later}
                  onChange={(e) => onChange({ ...value, date: e.target.value })}
                  aria-label="New date"
                  className="rounded-full border border-cocoa-700/15 bg-white px-4 py-1.5 text-sm outline-none focus:border-maroon-700 disabled:opacity-40"
                />
                <select
                  value={value.hour ?? ""}
                  disabled={disabled || value.later}
                  onChange={(e) =>
                    onChange({ ...value, hour: e.target.value === "" ? null : Number(e.target.value) })
                  }
                  aria-label="New time"
                  className="rounded-full border border-cocoa-700/15 bg-white px-4 py-1.5 text-sm outline-none focus:border-maroon-700 disabled:opacity-40"
                >
                  <option value="">Time…</option>
                  {SESSION_HOURS.map((h) => (
                    <option key={h} value={h}>
                      {hourLabel(h)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <label className="inline-flex items-center gap-2 pb-1.5 text-xs text-ink-700">
              <input
                type="checkbox"
                checked={value.later}
                disabled={disabled}
                onChange={(e) => onChange({ ...value, later: e.target.checked })}
                className="h-4 w-4 accent-maroon-800"
              />
              Set the new date later
            </label>
          </div>
          <p className="mt-2 text-[0.65rem] text-ink-400">
            Suggested a week on, at the same time. Saving adds the rescheduled
            session to the plan{value.later ? " without a date — it shows “Set a schedule first”" : " on this date"}.
          </p>
        </div>
      </td>
    </tr>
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
        "pb-2 text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-ink-400",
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
