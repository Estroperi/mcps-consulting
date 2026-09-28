"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import type { Meeting, MeetingAttendance, ProjectLeadDoc } from "@/lib/db/store";
import {
  computeProgress,
  deliveryOrder,
  detailState,
  meetingLabel,
  requiredNextBooking,
} from "@/lib/meetings";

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
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const progress = computeProgress(meetings, contracted);
  const mustBook = requiredNextBooking(meetings);
  const pendingCount = Object.keys(draft).length;

  async function saveAttendance() {
    setBusy(true);
    setError(null);
    try {
      for (const [meetingId, attendance] of Object.entries(draft)) {
        const res = await fetch(
          `/api/admin/project-leads/${leadId}/meetings/${meetingId}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "attendance", attendance }),
          },
        );
        const j = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          message?: string;
        };
        if (!res.ok || !j.ok) {
          setError(j.message ?? "Couldn't save attendance. Try again.");
          return;
        }
      }
      setDraft({});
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

  const missedWithoutReplacement = meetings.filter(
    (m) =>
      m.attendance === "no_show" &&
      !meetings.some((x) => x.replacesMeetingId === m.id),
  );

  return (
    <article className="card p-6 md:p-8">
      {/* No "Adjust" any more: the contracted count is set once, and a
          missed session is made good with a replacement rather than by
          changing the number. */}
      <ProgressHeader progress={progress} />

      <div className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-cocoa-700/12 text-left">
              <Th>Meeting</Th>
              <Th>Date</Th>
              <Th>Time</Th>
              <Th center>Present</Th>
              <Th center>No show</Th>
              <Th />
            </tr>
          </thead>
          <tbody>
            {deliveryOrder(meetings).map((m) => (
              <MeetingRow
                key={m.id}
                meeting={m}
                draft={draft[m.id]}
                disabled={busy || readOnly}
                readOnly={readOnly}
                shared={m.minutesLocked || docs.some((d) => d.meetingId === m.id)}
                onPick={(a) =>
                  setDraft((d) => {
                    // Clicking the same choice again clears it, so a
                    // misclick is recoverable before saving.
                    if (d[m.id] === a) {
                      const { [m.id]: _drop, ...rest } = d;
                      return rest;
                    }
                    return { ...d, [m.id]: a };
                  })
                }
              />
            ))}
          </tbody>
        </table>
      </div>

      {mustBook && !readOnly ? (
        <p className="mt-4 text-xs text-ink-400">
          <span className="font-semibold text-ink-900">
            {meetingLabel(mustBook)}
          </span>{" "}
          has no date yet — it&rsquo;s the next one the client is waiting on.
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
                    ? "A session was missed."
                    : `${missedWithoutReplacement.length} sessions were missed.`}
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
            delivered
            {progress.noShows > 0
              ? ` · ${progress.noShows} missed`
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
  draft,
  disabled,
  readOnly,
  shared = false,
  onPick,
}: {
  meeting: Meeting;
  draft?: MeetingAttendance;
  disabled: boolean;
  readOnly?: boolean;
  /** Something was shared at this session — a sent write-up or a file. */
  shared?: boolean;
  onPick: (a: MeetingAttendance) => void;
}) {
  const locked = Boolean(meeting.attendanceMarkedAt);
  const booked = Boolean(meeting.scheduledAt);
  const detail = detailState(meeting);

  const when = meeting.scheduledAt ? new Date(meeting.scheduledAt) : null;

  return (
    <tr className="border-b border-cocoa-700/8 last:border-0">
      <td className="py-3 pr-4">
        <p className="font-medium text-ink-900">{meetingLabel(meeting)}</p>
        {meeting.replacesMeetingId ? (
          <p className="mt-0.5 text-[0.65rem] uppercase tracking-[0.14em] text-ink-400">
            Replacement
          </p>
        ) : null}
      </td>

      <td className="py-3 pr-4 text-ink-700">
        {when
          ? when.toLocaleDateString("en-PH", {
              month: "short",
              day: "numeric",
              year: "numeric",
              timeZone: "Asia/Manila",
            })
          : <span className="text-ink-400">—</span>}
      </td>
      <td className="py-3 pr-4 text-ink-700">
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

      <td className="py-3 text-right">
        {/* The accountant sees one of two things and nothing else: a
            session either has a shared document to look at, or it
            doesn't. "Set a date", "mark attendance", "not written up"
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
    <td className="py-3 text-center">
      <button
        type="button"
        role="radio"
        aria-checked={saved || staged}
        aria-label={`${meetingLabel(meeting)} — ${
          value === "present" ? "present" : "no show"
        }`}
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
              ? "Set a date first"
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
