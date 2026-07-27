"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Reveal } from "@/components/ui/Reveal";
import { cn } from "@/lib/utils";
import { DOC_LABELS, docLabelMeta, guessDocLabel, type DocLabel } from "@/lib/finance";
import {
  IconChevronLeft,
  IconArrowRight,
  IconCheck,
  IconBriefcase,
  IconClose,
} from "@/components/icons/Icon";

/**
 * Create-a-lead form, shared by the Admin and Finance consoles.
 *
 * `basePath` is the only difference between the two: the endpoint and
 * the guard are identical (see canManageLeads), so the form shouldn't be
 * duplicated just to change where "back" points.
 */
export function NewLeadForm({ basePath }: { basePath: string }) {
  const router = useRouter();
  const [title, setTitle] = React.useState("");
  const [customerName, setCustomerName] = React.useState("");
  const [customerEmail, setCustomerEmail] = React.useState("");
  const [organization, setOrganization] = React.useState("");
  const [summary, setSummary] = React.useState("");
  const [state, setState] = React.useState<"idle" | "saving" | "ok" | "err">("idle");
  const [error, setError] = React.useState<string | null>(null);
  const [createdId, setCreatedId] = React.useState<string | null>(null);

  // Optional contract attached at creation time. The lead has no id
  // until it exists, so this uploads as a second step once we have one.
  const [file, setFile] = React.useState<File | null>(null);
  const [label, setLabel] = React.useState<DocLabel>("contract");
  const [attached, setAttached] = React.useState<string | null>(null);
  const [attachWarning, setAttachWarning] = React.useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  function pickFile(f: File | null) {
    setFile(f);
    setAttachWarning(null);
    if (f) setLabel(guessDocLabel(f.name));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setState("saving");
    setError(null);
    try {
      const res = await fetch("/api/admin/project-leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          customerName,
          customerEmail,
          organization,
          summary,
        }),
      });
      const j = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        lead?: { id: string };
        error?: string;
      };
      if (!res.ok || !j.ok || !j.lead) {
        setState("err");
        setError(
          j.error === "forbidden"
            ? "You don't have permission to create leads."
            : "Could not create lead. Please check the fields.",
        );
        return;
      }
      const leadId = j.lead.id;
      setCreatedId(leadId);

      // Second step: attach the file, if one was picked. A failure here
      // must not read as "the lead failed" — the lead exists either way,
      // so we surface it as a warning and point at the lead page.
      if (file) {
        try {
          const form = new FormData();
          form.set("file", file);
          form.set("label", label);
          const up = await fetch(`/api/admin/project-leads/${leadId}/docs`, {
            method: "POST",
            body: form,
          });
          const uj = (await up.json().catch(() => ({}))) as {
            ok?: boolean;
            error?: string;
          };
          if (!up.ok || !uj.ok) {
            setAttachWarning(
              uj.error === "too_large"
                ? "The lead was created, but the file was over 25 MB and wasn't attached."
                : "The lead was created, but the file couldn't be attached. Try again from the lead page.",
            );
          } else {
            setAttached(file.name);
          }
        } catch {
          setAttachWarning(
            "The lead was created, but the upload failed. Try again from the lead page.",
          );
        }
      }

      setState("ok");
      router.refresh();
    } catch {
      setState("err");
      setError("Network error.");
    }
  }

  return (
    <>
      <Reveal>
        <Link
          href={basePath}
          className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.22em] text-maroon-800 transition hover:text-maroon-700"
        >
          <IconChevronLeft className="h-4 w-4" />
          Back to project leads
        </Link>

        <h1 className="mt-6 font-display text-display-md text-ink-900">
          New <span className="accent-ital gradient-text">Project Lead</span>.
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-ink-400">
          Each project lead is a private workspace shared with one customer.
          Attach the signed contract and any other paperwork from inside the
          lead once it&rsquo;s created.
        </p>
      </Reveal>

      <Reveal>
        <div className="mt-8 card p-6 md:p-10">
          <AnimatePresence mode="wait">
            {state === "ok" ? (
              <motion.div
                key="ok"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="py-10 text-center"
              >
                <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-maroon-800 text-cream-50">
                  <IconCheck className="h-7 w-7" />
                </div>
                <h2 className="mt-5 font-display text-2xl text-ink-900">
                  Project Lead created.
                </h2>
                <p className="mt-2 text-ink-400">
                  {customerName || "Your customer"} has been invited.
                </p>

                {attached ? (
                  <p className="mx-auto mt-4 inline-flex max-w-md items-center gap-2 rounded-full bg-maroon-50 px-4 py-2 text-xs font-medium text-maroon-800">
                    <IconCheck className="h-4 w-4 shrink-0" />
                    {docLabelMeta[label]?.label ?? "File"} attached —{" "}
                    {attached}
                  </p>
                ) : attachWarning ? (
                  <p className="mx-auto mt-4 max-w-md rounded-2xl bg-gold-500/15 px-4 py-3 text-xs text-cocoa-900">
                    {attachWarning}
                  </p>
                ) : (
                  <p className="mt-2 text-sm text-ink-400">
                    Open the lead to attach the contract.
                  </p>
                )}
                <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                  <Link href={basePath} className="btn-ghost">
                    Back to all leads
                  </Link>
                  {createdId ? (
                    <Link href={`${basePath}/${createdId}`} className="btn-primary">
                      Open this lead
                      <IconArrowRight />
                    </Link>
                  ) : null}
                </div>
              </motion.div>
            ) : (
              <motion.form
                key="form"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onSubmit={onSubmit}
                className="space-y-5"
              >
                <Field
                  label="Engagement title"
                  value={title}
                  onChange={setTitle}
                  required
                  placeholder="Mariposa Group · Leadership academy rollout"
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    label="Customer name"
                    value={customerName}
                    onChange={setCustomerName}
                    required
                  />
                  <Field
                    label="Customer email"
                    type="email"
                    value={customerEmail}
                    onChange={setCustomerEmail}
                    required
                  />
                </div>
                <Field
                  label="Organization"
                  value={organization}
                  onChange={setOrganization}
                  required
                />
                <Field
                  label="Summary"
                  value={summary}
                  onChange={setSummary}
                  multiline
                  rows={4}
                  required
                  placeholder="What's the engagement, scope, and timeline?"
                />

                {/* Optional contract at creation — most engagements
                    arrive with the signed paperwork already in hand, and
                    making people create-then-navigate-then-upload loses
                    contracts. */}
                <fieldset className="rounded-2xl border border-dashed border-maroon-700/30 bg-bone-50/60 p-5">
                  <legend className="px-2 text-xs font-semibold uppercase tracking-[0.18em] text-ink-400">
                    Attach contract or file (optional)
                  </legend>

                  <input
                    ref={fileInputRef}
                    type="file"
                    onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
                    aria-label="Attach a contract or file"
                    className="mt-1 block w-full cursor-pointer rounded-2xl border border-ink-900/10 bg-white px-4 py-3 text-sm text-ink-900 file:mr-4 file:cursor-pointer file:rounded-full file:border-0 file:bg-maroon-800 file:px-4 file:py-1.5 file:text-xs file:font-semibold file:uppercase file:tracking-wider file:text-cream-50 hover:file:bg-maroon-700"
                  />
                  <p className="mt-2 text-[0.7rem] text-ink-400">
                    Max 25 MB. PDF, DOCX, PPTX, XLSX, images, and video all
                    supported. You can also attach it later from the lead.
                  </p>

                  {file ? (
                    <>
                      <div className="mt-4">
                        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-400">
                          Document type
                        </p>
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
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setFile(null);
                          if (fileInputRef.current) fileInputRef.current.value = "";
                        }}
                        className="mt-3 inline-flex items-center gap-1 text-[0.65rem] uppercase tracking-[0.18em] text-ink-400 transition hover:text-maroon-800"
                      >
                        <IconClose className="h-3 w-3" />
                        Remove {file.name}
                      </button>
                    </>
                  ) : null}
                </fieldset>

                {error ? <p className="text-xs text-maroon-800">{error}</p> : null}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-cocoa-700/10 pt-5">
                  <p className="inline-flex items-center gap-2 text-xs text-ink-400">
                    <IconBriefcase className="h-4 w-4" />
                    Creating a lead is recorded in the activity log.
                  </p>
                  <button
                    type="submit"
                    disabled={state === "saving"}
                    className="btn-primary"
                  >
                    {state === "saving"
                      ? file
                        ? "Creating & attaching…"
                        : "Creating…"
                      : file
                        ? "Create lead & attach file"
                        : "Create lead"}
                    <IconArrowRight />
                  </button>
                </div>
              </motion.form>
            )}
          </AnimatePresence>
        </div>
      </Reveal>
    </>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  multiline,
  rows = 4,
  required,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  multiline?: boolean;
  rows?: number;
  required?: boolean;
  placeholder?: string;
}) {
  const id = React.useId();
  const Element = (multiline ? "textarea" : "input") as "input" | "textarea";
  return (
    <label htmlFor={id} className="block">
      <span className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-400">
        {label}
      </span>
      <Element
        id={id}
        type={multiline ? undefined : type}
        value={value}
        onChange={(e) => onChange((e.target as HTMLInputElement).value)}
        rows={multiline ? rows : undefined}
        required={required}
        placeholder={placeholder}
        className="mt-1.5 w-full rounded-2xl border border-ink-900/10 bg-white px-4 py-3 text-sm text-ink-900 outline-none transition focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10"
      />
    </label>
  );
}
