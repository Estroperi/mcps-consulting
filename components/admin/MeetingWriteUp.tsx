"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import type { Meeting } from "@/lib/db/store";
import { meetingLabel } from "@/lib/meetings";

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
 * Minutes of the meeting, and the optional AI pass over them.
 *
 * The two live in separate boxes on purpose, and the admin's own notes
 * are never overwritten by the model. Both can be exported: whichever
 * version the consultant is happy with is the one that goes out, and
 * that choice belongs to them rather than to whichever ran last.
 */
export function MeetingWriteUp({
  leadId,
  engagement,
  customer,
  meeting,
  aiReady,
  aiReason,
}: Props) {
  const router = useRouter();
  const [minutes, setMinutes] = React.useState(meeting.minutes ?? "");
  const [summary, setSummary] = React.useState(meeting.aiSummary ?? "");
  const [saving, setSaving] = React.useState<"idle" | "saving" | "saved">("idle");
  const [thinking, setThinking] = React.useState(false);
  const [sharing, setSharing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const locked = meeting.minutesLocked;
  const dirty = minutes !== (meeting.minutes ?? "");

  async function post(body: unknown) {
    const res = await fetch(
      `/api/admin/project-leads/${leadId}/meetings/${meeting.id}/minutes`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      },
    );
    const j = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      message?: string;
      aiSummary?: string;
    };
    return { ok: res.ok && Boolean(j.ok), j };
  }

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
      setError(j.message ?? "Couldn't summarise.");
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

  function exportDoc(kind: "minutes" | "summary") {
    const body = kind === "summary" ? summary : minutes;
    if (!body.trim()) return;
    const when = meeting.scheduledAt
      ? new Date(meeting.scheduledAt).toLocaleString("en-PH", {
          dateStyle: "long",
          timeStyle: "short",
          timeZone: "Asia/Manila",
        })
      : "Date not set";

    const doc = [
      "MCPS CONSULTING",
      kind === "summary" ? "EXECUTIVE SUMMARY" : "MINUTES OF THE MEETING",
      "",
      `Engagement : ${engagement}`,
      `Client     : ${customer}`,
      `Session    : ${meetingLabel(meeting)}`,
      `Held       : ${when}`,
      "",
      "-".repeat(64),
      "",
      body.trim(),
      "",
    ].join("\n");

    const slug = `${meetingLabel(meeting)}-${kind}`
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

  return (
    <article className="card p-6 md:p-8">
      <h2 className="font-display text-xl text-ink-900">Meeting details</h2>

      <div className="mt-3">
        <p className="text-lg text-ink-900">{meetingLabel(meeting)}</p>
        <p className="mt-0.5 text-sm text-ink-400">
          {meeting.scheduledAt
            ? new Date(meeting.scheduledAt).toLocaleString("en-PH", {
                dateStyle: "long",
                timeStyle: "short",
                timeZone: "Asia/Manila",
              })
            : "No date set"}
          {meeting.attendance ? (
            <>
              {" · "}
              <span
                className={cn(
                  "font-medium",
                  meeting.attendance === "present"
                    ? "text-emerald-700"
                    : "text-rose-700",
                )}
              >
                {meeting.attendance === "present" ? "Present" : "No show"}
              </span>
            </>
          ) : null}
        </p>
      </div>

      {/* ─── Minutes ─────────────────────────────────────────────────── */}
      <div className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="minutes"
            className="text-sm font-medium text-ink-900"
          >
            Meeting minutes
          </label>
          {locked ? (
            <span className="rounded-full bg-bone-100 px-2.5 py-0.5 text-[0.6rem] font-bold uppercase tracking-[0.16em] text-cocoa-700">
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
            locked
              ? "cursor-default opacity-80"
              : "focus:border-maroon-700 focus:bg-cream-50",
          )}
        />

        <div className="mt-2.5 flex flex-wrap items-center justify-end gap-2">
          {!locked ? (
            <button
              type="button"
              onClick={save}
              disabled={saving === "saving" || !dirty}
              className="rounded-full border border-cocoa-700/20 px-4 py-1.5 text-xs text-ink-900 transition hover:border-maroon-700 disabled:opacity-40"
            >
              {saving === "saving" ? "Saving…" : "Save notes"}
            </button>
          ) : null}

          <button
            type="button"
            onClick={summarise}
            disabled={!aiReady || thinking || locked || minutes.trim().length < 40}
            title={aiReady ? undefined : aiReason}
            className={cn(
              "rounded-full border px-4 py-1.5 text-xs transition",
              aiReady && !locked
                ? "border-maroon-700/30 bg-maroon-50 text-maroon-800 hover:border-maroon-700"
                : "border-cocoa-700/15 text-ink-400",
              (thinking || !aiReady || locked || minutes.trim().length < 40) &&
                "cursor-not-allowed opacity-60",
            )}
          >
            {thinking ? "Summarising…" : "AI meeting summarizer"}
          </button>

          <button
            type="button"
            onClick={() => exportDoc("minutes")}
            disabled={!minutes.trim()}
            className="rounded-full border border-cocoa-700/20 px-4 py-1.5 text-xs text-ink-900 transition hover:border-maroon-700 disabled:opacity-40"
          >
            Export to docs
          </button>
        </div>

        {/* Said out loud rather than left as a dead button — a control
            that silently does nothing reads as broken software. */}
        {!aiReady ? (
          <p className="mt-2 text-right text-xs italic text-ink-400">
            {aiReason}
          </p>
        ) : null}
      </div>

      {/* ─── AI summary ──────────────────────────────────────────────── */}
      <AnimatePresence>
        {summary || thinking ? (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-6">
              <p className="text-sm font-medium text-ink-900">AI summary</p>
              <div className="mt-2 min-h-[10rem] whitespace-pre-wrap rounded-2xl border border-maroon-700/20 bg-maroon-50/40 p-4 text-sm leading-relaxed text-ink-900">
                {thinking ? (
                  <span className="text-ink-400">Reading your notes…</span>
                ) : (
                  summary
                )}
              </div>
              <div className="mt-2.5 flex justify-end">
                <button
                  type="button"
                  onClick={() => exportDoc("summary")}
                  disabled={!summary.trim()}
                  className="rounded-full border border-cocoa-700/20 px-4 py-1.5 text-xs text-ink-900 transition hover:border-maroon-700 disabled:opacity-40"
                >
                  Export to docs
                </button>
              </div>
              <p className="mt-2 text-xs italic text-ink-400">
                Generated from your notes. Read it before it goes out —
                it&rsquo;s your name on the record, not the model&rsquo;s.
              </p>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {error ? (
        <p className="mt-4 rounded-2xl border border-maroon-700/25 bg-maroon-50 p-3 text-xs text-maroon-800">
          {error}
        </p>
      ) : null}

      {/* ─── Share ───────────────────────────────────────────────────── */}
      {!locked ? (
        <div className="mt-6 border-t border-cocoa-700/10 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="max-w-md text-xs text-ink-400">
              Sharing sends this write-up to {customer}. Files can still be
              added afterwards, but the minutes stop being editable.
            </p>
            <button
              type="button"
              onClick={share}
              disabled={sharing || !minutes.trim()}
              className="btn-primary disabled:opacity-40"
            >
              {sharing ? "Sharing…" : "Share with the client"}
            </button>
          </div>
        </div>
      ) : null}
    </article>
  );
}
