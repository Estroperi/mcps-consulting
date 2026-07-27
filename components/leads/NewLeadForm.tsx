"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Reveal } from "@/components/ui/Reveal";
import {
  IconChevronLeft,
  IconArrowRight,
  IconCheck,
  IconBriefcase,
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
      setCreatedId(j.lead.id);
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
                  {customerName || "Your customer"} has been invited. Open the
                  lead to attach the contract.
                </p>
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
                    {state === "saving" ? "Creating…" : "Create lead"}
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
