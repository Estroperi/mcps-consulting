"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import type { ProjectLeadDoc, ProjectLeadDocLabel } from "@/lib/db/store";
import { docLabelMeta, DOC_LABELS, guessDocLabel } from "@/lib/finance";
import type { DocAnalysis } from "@/lib/clairea/documents";
import {
  IconPlus,
  IconCheck,
  IconClose,
  IconArrowUpRight,
  IconArrowRight,
} from "@/components/icons/Icon";
import { cn } from "@/lib/utils";

const kindStyles: Record<string, string> = {
  pdf: "bg-maroon-50 text-maroon-800",
  doc: "bg-bone-100 text-cocoa-700",
  slide: "bg-gold-500/15 text-cocoa-900",
  sheet: "bg-bone-100 text-cocoa-700",
  video: "bg-cocoa-700 text-cream-50",
  image: "bg-sand-100 text-cocoa-700",
  other: "bg-bone-100 text-ink-400",
};

interface Props {
  leadId: string;
  customerFirstName: string;
  docs: ProjectLeadDoc[];
  /** Copy shifts when finance is the one attaching a contract. */
  context?: "admin" | "finance";
  /**
   * Hides the attach control.
   *
   * On a lead with a meeting plan, everything shared with the client is
   * shared *at* a session, from that session's write-up. Leaving a second
   * upload here would produce documents belonging to the engagement and
   * to no meeting — invisible in the place the client goes looking.
   * Finance keeps its own copy of this card, where attaching the contract
   * is still exactly the right thing to do.
   */
  readOnly?: boolean;
}

export function ProjectLeadDocs({
  leadId,
  customerFirstName,
  docs: initial,
  context = "admin",
  readOnly = false,
}: Props) {
  const router = useRouter();
  const [docs, setDocs] = React.useState<ProjectLeadDoc[]>(initial);
  const [open, setOpen] = React.useState(false);
  const [file, setFile] = React.useState<File | null>(null);
  const [label, setLabel] = React.useState<ProjectLeadDocLabel>(
    context === "finance" ? "contract" : "other",
  );
  const [state, setState] = React.useState<"idle" | "uploading" | "ok" | "err">("idle");
  const [error, setError] = React.useState<string | null>(null);
  // What the classifier made of the last upload. Held at card level, not
  // inside the upload panel, so a mismatch notice survives the panel
  // closing on success — the whole point is that it gets read.
  const [analysis, setAnalysis] = React.useState<DocAnalysis | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  function pickFile(f: File | null) {
    setFile(f);
    setError(null);
    setAnalysis(null);
    if (f) setLabel(guessDocLabel(f.name));
  }

  async function upload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setState("uploading");
    setError(null);
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("label", label);
      const res = await fetch(`/api/admin/project-leads/${leadId}/docs`, {
        method: "POST",
        body: form,
      });
      const j = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        doc?: ProjectLeadDoc;
        error?: string;
        analysis?: DocAnalysis;
      };
      if (!res.ok || !j.ok || !j.doc) {
        setState("err");
        setError(
          j.error === "too_large"
            ? "File too large (25 MB max)."
            : j.error === "no_file"
            ? "Please choose a file."
            : "Upload failed. Try again.",
        );
        return;
      }
      setDocs((prev) => [j.doc!, ...prev]);
      setAnalysis(j.analysis ?? null);
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setState("ok");
      setOpen(false);
      setTimeout(() => setState("idle"), 1800);
      router.refresh();
    } catch {
      setState("err");
      setError("Network error.");
    }
  }

  return (
    <article className="card p-6 md:p-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl text-ink-900">
            {context === "finance" ? "Contracts & documents" : "Shared documents"}
          </h2>
          <p className="mt-1 text-xs text-ink-400">
            {context === "finance"
              ? `Attach the signed contract this engagement is billed against. ${customerFirstName} sees these too.`
              : `${customerFirstName} sees these inside their dashboard.`}
          </p>
        </div>
        {readOnly ? null : (
          <button
            type="button"
            onClick={() => setOpen((s) => !s)}
            className="btn-primary"
          >
            <IconPlus className="h-4 w-4" />
            {open
              ? "Cancel upload"
              : context === "finance"
                ? "Attach contract or document"
                : "Upload a document"}
          </button>
        )}
      </div>

      <AnimatePresence>
        {analysis ? (
          <DocAnalysisNotice
            analysis={analysis}
            onDismiss={() => setAnalysis(null)}
          />
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {open ? (
          <motion.form
            onSubmit={upload}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-5 overflow-hidden rounded-2xl border border-dashed border-maroon-700/30 bg-bone-50/60 p-5"
          >
            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-400">
                Choose a file
              </span>
              <input
                ref={fileInputRef}
                type="file"
                onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
                className="mt-2 block w-full cursor-pointer rounded-2xl border border-ink-900/10 bg-white px-4 py-3 text-sm text-ink-900 file:mr-4 file:cursor-pointer file:rounded-full file:border-0 file:bg-maroon-800 file:px-4 file:py-1.5 file:text-xs file:font-semibold file:uppercase file:tracking-wider file:text-cream-50 hover:file:bg-maroon-700"
              />
            </label>
            <p className="mt-2 text-[0.7rem] text-ink-400">
              Max 25 MB. PDF, DOCX, PPTX, XLSX, images, and video all supported.
            </p>

            {/* What the file *is* — finance filters on this to find the
                contract behind an invoice. Guessed from the filename,
                overridable here. */}
            <fieldset className="mt-4">
              <legend className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-400">
                Document type
              </legend>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {DOC_LABELS.map((l) => {
                  const selected = label === l;
                  return (
                    <button
                      key={l}
                      type="button"
                      onClick={() => setLabel(l)}
                      aria-pressed={selected}
                      className={cn(
                        "rounded-full px-3 py-1.5 text-[0.65rem] font-semibold uppercase tracking-[0.14em] transition",
                        selected
                          ? "bg-maroon-800 text-cream-50 shadow-soft"
                          : "bg-bone-100 text-ink-400 hover:text-cocoa-900",
                      )}
                    >
                      {docLabelMeta[l]?.label ?? l}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {error ? (
              <p className="mt-3 text-xs text-maroon-800">{error}</p>
            ) : null}

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setFile(null);
                  setError(null);
                }}
                className="btn-ghost"
              >
                <IconClose className="h-4 w-4" /> Cancel
              </button>
              <button
                type="submit"
                disabled={!file || state === "uploading"}
                className="btn-primary"
              >
                {state === "uploading" ? "Uploading…" : `Share with ${customerFirstName}`}
                <IconArrowRight />
              </button>
            </div>
          </motion.form>
        ) : null}
      </AnimatePresence>

      {state === "ok" ? (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-4 inline-flex items-center gap-2 rounded-full bg-maroon-800 px-3 py-1.5 text-xs text-cream-50"
        >
          <IconCheck className="h-3.5 w-3.5" /> Shared. The customer can see it now.
        </motion.div>
      ) : null}

      {docs.length === 0 ? (
        <p className="py-10 text-center text-sm text-ink-400">
          No documents shared yet. Upload your first to make it visible to {customerFirstName}.
        </p>
      ) : (
        <ul className="divide-y divide-cocoa-700/5">
          {docs.map((d) => (
            <li
              key={d.id}
              className="flex flex-wrap items-center justify-between gap-3 py-4"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className={cn(
                    "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-[0.6rem] font-bold uppercase tracking-[0.18em]",
                    kindStyles[d.kind] ?? kindStyles.other,
                  )}
                >
                  {d.kind}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-medium text-ink-900">
                      {d.name}
                    </p>
                    {d.label && d.label !== "other" ? (
                      <span
                        className={cn(
                          "shrink-0 rounded-full px-2 py-0.5 text-[0.55rem] font-bold uppercase tracking-[0.16em]",
                          docLabelMeta[d.label]?.chip ?? docLabelMeta.other!.chip,
                        )}
                      >
                        {docLabelMeta[d.label]?.label ?? d.label}
                      </span>
                    ) : null}
                    {/* The type is guessed from the filename on upload,
                        and a typo makes it guess wrong. Correcting it
                        used to mean uploading the file again. */}
                    <DocTypePicker
                      leadId={leadId}
                      docId={d.id}
                      current={d.label ?? "other"}
                    />
                  </div>
                  <p className="text-xs text-ink-400">
                    {d.size} · uploaded by {d.uploadedBy} ·{" "}
                    {new Date(d.uploadedAt).toLocaleString("en-PH", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-[0.6rem] uppercase tracking-[0.22em] text-maroon-800">
                  Visible to customer
                </span>
                {d.has_bytes ? (
                  <a
                    href={`/api/admin/project-leads/${leadId}/docs/${d.id}`}
                    className="btn-ghost text-xs"
                    download={d.name}
                  >
                    Download
                    <IconArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                ) : (
                  <span className="rounded-full bg-bone-100 px-3 py-1 text-[0.65rem] uppercase tracking-[0.18em] text-ink-400">
                    Sample
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

/**
 * Retype a document in place.
 *
 * Deliberately a plain `<select>`: this is a correction, not a
 * decision, and it should cost one click from anywhere in the list
 * rather than opening a form. Saves on change and refreshes the page
 * so the contract banner above re-evaluates immediately.
 */
function DocTypePicker({
  leadId,
  docId,
  current,
}: {
  leadId: string;
  docId: string;
  current: ProjectLeadDocLabel;
}) {
  const router = useRouter();
  const [value, setValue] = React.useState<ProjectLeadDocLabel>(current);
  const [busy, setBusy] = React.useState(false);
  const [failed, setFailed] = React.useState(false);

  async function change(next: ProjectLeadDocLabel) {
    const previous = value;
    setValue(next);
    setBusy(true);
    setFailed(false);
    try {
      const res = await fetch(
        `/api/admin/project-leads/${leadId}/docs/${docId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ label: next }),
        },
      );
      if (!res.ok) throw new Error("failed");
      router.refresh();
    } catch {
      // Put it back rather than leave the control claiming something
      // the database doesn't say.
      setValue(previous);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex items-center gap-1">
      <label className="sr-only" htmlFor={`doctype-${docId}`}>
        Document type
      </label>
      <select
        id={`doctype-${docId}`}
        value={value}
        disabled={busy}
        onChange={(e) => change(e.target.value as ProjectLeadDocLabel)}
        className={cn(
          "rounded-full border bg-bone-50 px-2 py-0.5 text-[0.6rem] font-semibold uppercase tracking-[0.12em] text-cocoa-700 outline-none transition",
          failed
            ? "border-maroon-700 text-maroon-800"
            : "border-cocoa-700/20 hover:border-maroon-700/50",
          busy && "opacity-50",
        )}
        title={failed ? "Couldn't save — try again" : "Change document type"}
      >
        {DOC_LABELS.map((l) => (
          <option key={l} value={l}>
            {docLabelMeta[l]?.label ?? l}
          </option>
        ))}
      </select>
    </span>
  );
}

/**
 * What the classifier made of the document that was just filed.
 *
 * Two tones on purpose. A mismatch is a warning and looks like one — it
 * is the case Wesly asked for, where a file goes in as the contract and
 * isn't one. Everything else is a quiet confirmation, because a notice
 * that shouts on every successful upload stops being read by the second
 * week, and then it is not there on the day it matters.
 */
function DocAnalysisNotice({
  analysis,
  onDismiss,
}: {
  analysis: DocAnalysis;
  onDismiss: () => void;
}) {
  const warn = Boolean(analysis.mismatch);

  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
      className="mb-5 overflow-hidden"
    >
      <div
        className={cn(
          "rounded-2xl border p-4",
          warn
            ? "border-maroon-700/40 bg-maroon-50"
            : "border-cocoa-700/15 bg-bone-50/60",
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p
              className={cn(
                "text-xs font-semibold uppercase tracking-[0.12em]",
                warn ? "text-maroon-800" : "text-cocoa-700",
              )}
            >
              {warn ? "Check this file" : "Read on upload"}
            </p>

            <p className="mt-1.5 text-sm text-ink-900">
              {analysis.mismatch
                ? analysis.mismatch.message
                : `Reads like ${
                    docLabelMeta[analysis.label]?.label.toLowerCase() ??
                    analysis.label
                  }.`}
            </p>

            <p className="mt-1.5 text-xs text-ink-400">
              {analysis.reasons.join(" · ")}
              {" · "}
              {analysis.confidence} confidence
              {analysis.source === "llm" ? " · Claude" : " · rules"}
            </p>

            {/* Said plainly rather than hidden, because a verdict from a
                filename is a much weaker claim than one from content and
                the reader should be able to tell them apart. */}
            {analysis.read === "none" ? (
              <p className="mt-1 text-xs italic text-ink-400">
                Based on the filename only — the file’s contents couldn’t be
                read.
              </p>
            ) : null}
          </div>

          <button
            type="button"
            onClick={onDismiss}
            className="shrink-0 rounded-full px-2 py-1 text-xs text-ink-400 transition hover:bg-bone-100 hover:text-ink-900"
            aria-label="Dismiss"
          >
            Dismiss
          </button>
        </div>
      </div>
    </motion.div>
  );
}
