"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import type { Meeting } from "@/lib/db/store";
import {
  ATTENDANCE_LABEL,
  NO_SHOW_REASONS,
  OTHER_REASON,
  meetingLabel,
  reasonsFrom,
} from "@/lib/meetings";
import { IconSparkle } from "@/components/icons/Icon";

type Props = {
  leadId: string;
  engagement: string;
  customer: string;
  meeting: Meeting;
  /** Whether the Claude layer is actually available right now. */
  aiReady: boolean;
  aiReason: string;
};

/**
 * A session's "add details" (client, 10 October 2026):
 *
 *   Held                 the minutes of the meeting, the AI write-up of
 *                        them (header, summary, action items and
 *                        recommendations), sharing with the client — and,
 *                        on the page below, sharing a file.
 *   Didn't push through  a no-show report instead: tick the reasons, add
 *                        notes, and "Draft formal report" writes it up —
 *                        Claude when the AI layer is on, the formal
 *                        template when it isn't. The draft lands in the box
 *                        to be edited, then shared. No files here.
 *
 * Both open with the session's own facts — date and time, which meeting,
 * the engagement — written in for the admin.
 */
export function MeetingWriteUp(props: Props) {
  return props.meeting.attendance === "no_show" ? <NoShowReport {...props} /> : <Minutes {...props} />;
}

/* ─── Shared bits ────────────────────────────────────────────────────── */

function useWriteUpApi(leadId: string, meetingId: string) {
  return React.useCallback(
    async (body: unknown) => {
      const res = await fetch(`/api/admin/project-leads/${leadId}/meetings/${meetingId}/minutes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const j = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        aiSummary?: string;
        report?: string;
        by?: "ai" | "template";
      };
      return { ok: res.ok && Boolean(j.ok), j };
    },
    [leadId, meetingId],
  );
}

function sessionWhen(meeting: Meeting): string {
  return meeting.scheduledAt
    ? new Date(meeting.scheduledAt).toLocaleString("en-PH", {
        dateStyle: "long",
        timeStyle: "short",
        timeZone: "Asia/Manila",
      })
    : "No date set";
}

function Heading({ meeting, title }: { meeting: Meeting; title: string }) {
  return (
    <>
      <h2 className="font-display text-xl text-ink-900">{title}</h2>
      <div className="mt-3">
        <p className="text-lg text-ink-900">{meetingLabel(meeting)}</p>
        <p className="mt-0.5 text-sm text-ink-400">
          {sessionWhen(meeting)}
          {meeting.attendance ? (
            <>
              {" · "}
              <span
                className={cn(
                  "font-medium",
                  meeting.attendance === "present" ? "text-emerald-700" : "text-rose-700",
                )}
              >
                {ATTENDANCE_LABEL[meeting.attendance]}
              </span>
            </>
          ) : null}
        </p>
      </div>
    </>
  );
}

function exportText(fileStem: string, heading: string, props: Props, body: string) {
  if (!body.trim()) return;
  // The AI write-ups already open with their own header.
  const doc = /^(MINUTES OF THE MEETING|NO-SHOW REPORT)\b/.test(body.trim())
    ? `MCPS CONSULTING\n\n${body.trim()}\n`
    : [
        "MCPS CONSULTING",
        heading,
        "",
        `Engagement : ${props.engagement}`,
        `Client     : ${props.customer}`,
        `Session    : ${meetingLabel(props.meeting)}`,
        `Date       : ${sessionWhen(props.meeting)}`,
        "",
        "-".repeat(64),
        "",
        body.trim(),
        "",
      ].join("\n");
  const slug = `${meetingLabel(props.meeting)}-${fileStem}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const blob = new Blob([doc], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${slug}.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

const pill =
  "rounded-full border border-cocoa-700/20 px-4 py-1.5 text-xs text-ink-900 transition hover:border-maroon-700 disabled:opacity-40";

function ShareBar({
  customer,
  disabled,
  busy,
  onShare,
  what,
}: {
  customer: string;
  disabled: boolean;
  busy: boolean;
  onShare: () => void;
  what: string;
}) {
  return (
    <div className="mt-6 border-t border-cocoa-700/10 pt-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-md text-xs text-ink-400">
          Sharing sends this {what} to {customer}. It stops being editable once shared.
        </p>
        <button type="button" onClick={onShare} disabled={disabled || busy} className="btn-primary disabled:opacity-40">
          {busy ? "Sharing…" : "Share with the client"}
        </button>
      </div>
    </div>
  );
}

/* ─── Held: the minutes of the meeting ───────────────────────────────── */

function Minutes(props: Props) {
  const { meeting, aiReady, aiReason, customer } = props;
  const router = useRouter();
  const post = useWriteUpApi(props.leadId, meeting.id);
  const [minutes, setMinutes] = React.useState(meeting.minutes ?? "");
  const [summary, setSummary] = React.useState(meeting.aiSummary ?? "");
  const [saving, setSaving] = React.useState<"idle" | "saving" | "saved">("idle");
  const [thinking, setThinking] = React.useState(false);
  const [sharing, setSharing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const locked = meeting.minutesLocked;
  const dirty = minutes !== (meeting.minutes ?? "");

  async function save() {
    setSaving("saving");
    setError(null);
    const { ok, j } = await post({ action: "save", minutes });
    if (!ok) {
      setError(j.message ?? "Couldn't save.");
      setSaving("idle");
      return;
    }
    setSaving("saved");
    setTimeout(() => setSaving("idle"), 1600);
    router.refresh();
  }

  async function summarise() {
    setThinking(true);
    setError(null);
    const { ok, j } = await post({ action: "summarise", minutes });
    if (!ok) {
      setError(j.message ?? "Couldn't write it up.");
      setThinking(false);
      return;
    }
    setSummary(j.aiSummary ?? "");
    setThinking(false);
    router.refresh();
  }

  async function share() {
    setSharing(true);
    setError(null);
    // Save first — sharing what's on screen, not what was last persisted.
    if (dirty) {
      const saved = await post({ action: "save", minutes });
      if (!saved.ok) {
        setError(saved.j.message ?? "Couldn't save before sharing.");
        setSharing(false);
        return;
      }
    }
    const { ok, j } = await post({ action: "share" });
    if (!ok) {
      setError(j.message ?? "Couldn't share.");
      setSharing(false);
      return;
    }
    setSharing(false);
    router.refresh();
  }

  return (
    <article className="card p-6 md:p-8">
      <Heading meeting={meeting} title="Minutes of the meeting" />

      <div className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="minutes" className="text-sm font-medium text-ink-900">
            Your notes
          </label>
          {locked ? (
            <span className="rounded-full bg-bone-100 px-2.5 py-0.5 text-[0.7rem] font-bold uppercase tracking-[0.08em] text-cocoa-700">
              Shared — read only
            </span>
          ) : saving === "saved" ? (
            <span className="text-xs text-maroon-800">Saved</span>
          ) : dirty ? (
            <span className="text-xs text-ink-400">Unsaved changes</span>
          ) : null}
        </div>

        <textarea
          id="minutes"
          value={minutes}
          onChange={(e) => setMinutes(e.target.value)}
          readOnly={locked}
          rows={10}
          placeholder="What was discussed, what was decided, who is doing what…"
          className={cn(
            "mt-2 w-full rounded-2xl border border-cocoa-700/20 bg-bone-50/60 p-4 text-sm leading-relaxed text-ink-900 outline-none transition",
            locked ? "cursor-default opacity-80" : "focus:border-maroon-700 focus:bg-cream-50",
          )}
        />

        <div className="mt-2.5 flex flex-wrap items-center justify-end gap-2">
          {!locked ? (
            <button type="button" onClick={save} disabled={saving === "saving" || !dirty} className={pill}>
              {saving === "saving" ? "Saving…" : "Save notes"}
            </button>
          ) : null}

          <button
            type="button"
            onClick={summarise}
            disabled={!aiReady || thinking || locked || minutes.trim().length < 40}
            title={aiReady ? undefined : aiReason}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs transition",
              aiReady && !locked
                ? "border-maroon-700/30 bg-maroon-50 text-maroon-800 hover:border-maroon-700"
                : "border-cocoa-700/15 text-ink-400",
              (thinking || !aiReady || locked || minutes.trim().length < 40) && "cursor-not-allowed opacity-60",
            )}
          >
            <IconSparkle className="h-3.5 w-3.5" />
            {thinking ? "Writing it up…" : "AI summary & recommendations"}
          </button>

          <button type="button" onClick={() => exportText("minutes", "MINUTES OF THE MEETING", props, minutes)} disabled={!minutes.trim()} className={pill}>
            Export to docs
          </button>
        </div>

        {/* Said out loud rather than left as a dead button. */}
        {!aiReady ? <p className="mt-2 text-right text-xs italic text-ink-400">{aiReason}</p> : null}
      </div>

      <AnimatePresence>
        {summary || thinking ? (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-6">
              <p className="text-sm font-medium text-ink-900">AI write-up</p>
              <div className="mt-2 min-h-[10rem] whitespace-pre-wrap rounded-2xl border border-maroon-700/20 bg-maroon-50/40 p-4 text-sm leading-relaxed text-ink-900">
                {thinking ? <span className="text-ink-400">Reading your notes…</span> : summary}
              </div>
              <div className="mt-2.5 flex justify-end">
                <button type="button" onClick={() => exportText("write-up", "MINUTES OF THE MEETING", props, summary)} disabled={!summary.trim()} className={pill}>
                  Export to docs
                </button>
              </div>
              <p className="mt-2 text-xs italic text-ink-400">
                Written from your notes, with the session&rsquo;s date, time and number filled in.
                Read it before it goes out — it&rsquo;s your name on the record, not the model&rsquo;s.
              </p>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {error ? (
        <p className="mt-4 rounded-2xl border border-maroon-700/25 bg-maroon-50 p-3 text-xs text-maroon-800">{error}</p>
      ) : null}

      {!locked ? (
        <ShareBar customer={customer} disabled={!minutes.trim()} busy={sharing} onShare={share} what="write-up" />
      ) : null}
    </article>
  );
}

/* ─── Didn't push through: the no-show report ────────────────────────── */

function NoShowReport(props: Props) {
  const { meeting, aiReady, customer } = props;
  const router = useRouter();
  const post = useWriteUpApi(props.leadId, meeting.id);
  const initial = reasonsFrom(meeting.missedReason);
  const known = (r: string) => (NO_SHOW_REASONS as readonly string[]).includes(r);
  const [picked, setPicked] = React.useState<string[]>(initial.picked.filter(known));
  const [other, setOther] = React.useState(initial.other);
  const [notes, setNotes] = React.useState("");
  const [report, setReport] = React.useState(meeting.minutes ?? "");
  const [busy, setBusy] = React.useState<"draft" | "save" | "share" | null>(null);
  const [saved, setSaved] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const locked = meeting.minutesLocked;
  const dirty = report !== (meeting.minutes ?? "");
  const noShow = { reasons: picked, other };
  const reasonsOk = picked.length > 0 && (!picked.includes(OTHER_REASON) || other.trim().length > 1);

  function toggle(r: string) {
    setPicked((p) => (p.includes(r) ? p.filter((x) => x !== r) : [...p, r]));
  }

  async function draft() {
    setBusy("draft");
    setError(null);
    const { ok, j } = await post({ action: "report", notes, noShow });
    setBusy(null);
    if (!ok) {
      setError(j.message ?? "Couldn't draft the report.");
      return;
    }
    setReport(j.report ?? "");
    router.refresh();
  }

  async function save() {
    setBusy("save");
    setError(null);
    const { ok, j } = await post({ action: "save", minutes: report, noShow });
    setBusy(null);
    if (!ok) {
      setError(j.message ?? "Couldn't save.");
      return;
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 1600);
    router.refresh();
  }

  async function share() {
    setBusy("share");
    setError(null);
    const first = await post({ action: "save", minutes: report, noShow });
    if (!first.ok) {
      setError(first.j.message ?? "Couldn't save before sharing.");
      setBusy(null);
      return;
    }
    const { ok, j } = await post({ action: "share" });
    setBusy(null);
    if (!ok) {
      setError(j.message ?? "Couldn't share.");
      return;
    }
    router.refresh();
  }

  return (
    <article className="card p-6 md:p-8">
      <Heading meeting={meeting} title="No-show report" />

      {/* The reasons — as many as apply. */}
      <fieldset className="mt-6" disabled={locked}>
        <legend className="text-sm font-medium text-ink-900">Why didn&rsquo;t it push through?</legend>
        <p className="text-xs text-ink-400">Tick every reason that applies.</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {NO_SHOW_REASONS.map((r) => {
            const on = picked.includes(r);
            return (
              <label
                key={r}
                className={cn(
                  "flex cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2.5 text-sm transition",
                  on ? "border-maroon-700/40 bg-maroon-50 text-ink-900" : "border-cocoa-700/15 bg-white text-ink-700 hover:border-maroon-700/30",
                  locked && "cursor-default opacity-80",
                )}
              >
                <input type="checkbox" checked={on} onChange={() => toggle(r)} className="mt-0.5 h-4 w-4 shrink-0 accent-maroon-800" />
                {r}
              </label>
            );
          })}
        </div>
        {picked.includes(OTHER_REASON) ? (
          <input
            type="text"
            value={other}
            maxLength={250}
            onChange={(e) => setOther(e.target.value)}
            placeholder="The other reason, in a few words"
            className="mt-2 w-full rounded-2xl border border-cocoa-700/15 bg-white px-4 py-2 text-sm outline-none focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10"
          />
        ) : null}

        {!locked ? (
          <>
            <label htmlFor="noshow-notes" className="mt-4 block text-sm font-medium text-ink-900">
              Notes <span className="font-normal text-ink-400">(optional)</span>
            </label>
            <textarea
              id="noshow-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              placeholder="Anything the report should mention — who called, when it was cancelled…"
              className="mt-1.5 w-full rounded-2xl border border-cocoa-700/20 bg-bone-50/60 p-3 text-sm text-ink-900 outline-none focus:border-maroon-700"
            />
            <div className="mt-2.5 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={draft}
                disabled={!reasonsOk || busy !== null}
                className="inline-flex items-center gap-1.5 rounded-full border border-maroon-700/30 bg-maroon-50 px-4 py-1.5 text-xs font-medium text-maroon-800 transition hover:border-maroon-700 disabled:opacity-50"
              >
                <IconSparkle className="h-3.5 w-3.5" />
                {busy === "draft" ? "Drafting…" : report ? "Redraft formal report" : "Draft formal report"}
              </button>
            </div>
            <p className="mt-1.5 text-right text-[0.7rem] text-ink-400">
              {aiReady
                ? "Claude writes the formal report from the reasons and your notes."
                : "The AI layer is off, so the report is drafted from the formal template."}
            </p>
          </>
        ) : null}
      </fieldset>

      {/* The report itself — editable once drafted. */}
      <AnimatePresence>
        {report || busy === "draft" ? (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="overflow-hidden">
            <div className="mt-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="report" className="text-sm font-medium text-ink-900">
                  The report
                </label>
                {locked ? (
                  <span className="rounded-full bg-bone-100 px-2.5 py-0.5 text-[0.7rem] font-bold uppercase tracking-[0.08em] text-cocoa-700">
                    Shared — read only
                  </span>
                ) : saved ? (
                  <span className="text-xs text-maroon-800">Saved</span>
                ) : dirty ? (
                  <span className="text-xs text-ink-400">Unsaved changes</span>
                ) : null}
              </div>
              <textarea
                id="report"
                value={busy === "draft" ? "Drafting the report…" : report}
                onChange={(e) => setReport(e.target.value)}
                readOnly={locked || busy === "draft"}
                rows={16}
                className={cn(
                  "mt-2 w-full whitespace-pre-wrap rounded-2xl border border-cocoa-700/20 bg-bone-50/60 p-4 font-mono text-[0.8rem] leading-relaxed text-ink-900 outline-none transition",
                  locked ? "cursor-default opacity-80" : "focus:border-maroon-700 focus:bg-cream-50",
                )}
              />
              <div className="mt-2.5 flex flex-wrap items-center justify-end gap-2">
                {!locked ? (
                  <button type="button" onClick={save} disabled={busy !== null || (!dirty && !reasonsOk)} className={pill}>
                    {busy === "save" ? "Saving…" : "Save report"}
                  </button>
                ) : null}
                <button type="button" onClick={() => exportText("no-show-report", "NO-SHOW REPORT", props, report)} disabled={!report.trim()} className={pill}>
                  Export to docs
                </button>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {error ? (
        <p className="mt-4 rounded-2xl border border-maroon-700/25 bg-maroon-50 p-3 text-xs text-maroon-800">{error}</p>
      ) : null}

      {!locked ? (
        <ShareBar customer={customer} disabled={!report.trim() || !reasonsOk} busy={busy === "share"} onShare={share} what="no-show report" />
      ) : null}
    </article>
  );
}
