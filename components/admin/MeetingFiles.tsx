"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import type { ProjectLeadDoc, ProjectLeadDocLabel } from "@/lib/db/store";
import { docLabelMeta } from "@/lib/finance";
import { IconPlus } from "@/components/icons/Icon";

/**
 * What may be shared at a session.
 *
 * Invoices and receipts are absent deliberately. Money leaves the firm
 * through the Finance console, where it is raised against the engagement
 * and carries VAT, an invoice number and a due date. A bill attached to a
 * meeting write-up would be a second, unnumbered path to the client for
 * the one kind of document that must have exactly one.
 *
 * The contract is absent for the opposite reason: it belongs to the
 * engagement as a whole, not to any single session.
 */
const SHAREABLE: ProjectLeadDocLabel[] = ["brief", "proposal", "other"];

type Props = {
  leadId: string;
  meetingId: string;
  customerFirstName: string;
  docs: ProjectLeadDoc[];
};

export function MeetingFiles({
  leadId,
  meetingId,
  customerFirstName,
  docs: initial,
}: Props) {
  const router = useRouter();
  const [docs, setDocs] = React.useState(initial);
  const [open, setOpen] = React.useState(false);
  const [file, setFile] = React.useState<File | null>(null);
  const [label, setLabel] = React.useState<ProjectLeadDocLabel>("brief");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  async function upload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("label", label);
      form.set("meetingId", meetingId);

      const res = await fetch(`/api/admin/project-leads/${leadId}/docs`, {
        method: "POST",
        body: form,
      });
      const j = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        doc?: ProjectLeadDoc;
        error?: string;
      };
      if (!res.ok || !j.ok || !j.doc) {
        setError(
          j.error === "too_large"
            ? "File too large (25 MB max)."
            : j.error === "label_not_allowed"
              ? "Invoices and receipts are shared from the Finance console."
              : "Upload failed. Try again.",
        );
        return;
      }
      setDocs((d) => [j.doc!, ...d]);
      setFile(null);
      if (inputRef.current) inputRef.current.value = "";
      setOpen(false);
      router.refresh();
    } catch {
      setError("Network error.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="card p-6 md:p-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl text-ink-900">
            Files shared at this session
          </h2>
          <p className="mt-1 text-xs text-ink-400">
            {customerFirstName} sees these against this meeting in their
            dashboard.
          </p>
        </div>
        <button type="button" onClick={() => setOpen((s) => !s)} className="btn-primary">
          <IconPlus className="h-4 w-4" />
          {open ? "Cancel" : "Share a file"}
        </button>
      </div>

      <AnimatePresence>
        {open ? (
          <motion.form
            onSubmit={upload}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-5 overflow-hidden rounded-2xl border border-dashed border-maroon-700/30 bg-bone-50/60 p-5"
          >
            <input
              ref={inputRef}
              type="file"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="block w-full text-sm text-ink-900 file:mr-3 file:rounded-full file:border-0 file:bg-maroon-800 file:px-4 file:py-2 file:text-xs file:font-medium file:text-cream-50"
            />

            <div className="mt-4 flex flex-wrap gap-2">
              {SHAREABLE.map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLabel(l)}
                  className={cn(
                    "rounded-full border px-3.5 py-1.5 text-xs transition",
                    label === l
                      ? "border-maroon-800 bg-maroon-800 text-cream-50"
                      : "border-cocoa-700/20 hover:border-maroon-700/40",
                  )}
                >
                  {docLabelMeta[l]?.label ?? l}
                </button>
              ))}
            </div>

            <p className="mt-3 text-xs text-ink-400">
              Minutes, decks and working documents. Invoices and receipts go
              out from the Finance console, not from here.
            </p>

            <button
              type="submit"
              disabled={!file || busy}
              className="btn-primary mt-4 disabled:opacity-40"
            >
              {busy ? "Sharing…" : `Share with ${customerFirstName}`}
            </button>
          </motion.form>
        ) : null}
      </AnimatePresence>

      {error ? <p className="mb-4 text-xs text-maroon-800">{error}</p> : null}

      {docs.length === 0 ? (
        <p className="text-sm text-ink-400">
          Nothing shared at this session yet.
        </p>
      ) : (
        <ul className="space-y-2">
          {docs.map((d) => (
            <li
              key={d.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cocoa-700/10 bg-bone-50/50 px-4 py-3"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-ink-900">
                  {d.name}
                </p>
                <p className="mt-0.5 text-xs text-ink-400">
                  {d.size} · {d.uploadedBy} ·{" "}
                  {new Date(d.uploadedAt).toLocaleDateString("en-PH", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </p>
              </div>
              {d.has_bytes ? (
                <a
                  href={`/api/admin/project-leads/${leadId}/docs/${d.id}`}
                  className="shrink-0 rounded-full border border-cocoa-700/20 px-3.5 py-1.5 text-xs text-ink-900 transition hover:border-maroon-700"
                >
                  Download
                </a>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
