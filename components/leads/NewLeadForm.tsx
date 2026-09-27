"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Reveal } from "@/components/ui/Reveal";
import { cn } from "@/lib/utils";
import type {
  DocAnalysis,
  MeetingCountGuess,
  SignedDateGuess,
} from "@/lib/clairea/documents";
import { ordinal } from "@/lib/meetings";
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
 * the guard are identical (see canEditLeads), so the form should not be
 * duplicated just to change where "back" points. Both consoles reach it,
 * but only an admin gets past the guard behind it.
 *
 * The contract is required rather than optional, and it is checked before
 * anything is created. Everything downstream hangs off it — the session
 * count, the progress figure, the invoices raised against the engagement
 * — so the moment to catch the wrong file is while it can still be
 * swapped, not after a lead has been built around it.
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
  const [attachWarning, setAttachWarning] = React.useState<string | null>(null);

  // The contract, and what reading it turned up.
  const [file, setFile] = React.useState<File | null>(null);
  const [checking, setChecking] = React.useState(false);
  const [analysis, setAnalysis] = React.useState<DocAnalysis | null>(null);
  const [guess, setGuess] = React.useState<MeetingCountGuess | null>(null);
  const [overrideWarning, setOverrideWarning] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  // When the contract was signed — the engagement's date started. Read
  // from the contract when it can be; typed in when it can't.
  const [signedDate, setSignedDate] = React.useState("");
  const [dateGuess, setDateGuess] = React.useState<SignedDateGuess | null>(null);

  // The plan. Empty string until someone decides — never defaulted, since
  // it becomes the denominator of every percentage on the engagement.
  const [count, setCount] = React.useState("");
  const [firstDate, setFirstDate] = React.useState("");
  const [firstTime, setFirstTime] = React.useState("");

  const planned = Number(count) > 0 ? Number(count) : 0;
  const contractOk = analysis?.label === "contract";
  const canSubmit =
    Boolean(file) &&
    !checking &&
    (contractOk || overrideWarning) &&
    Boolean(signedDate);

  async function pickFile(f: File | null) {
    setFile(f);
    setAnalysis(null);
    setGuess(null);
    setOverrideWarning(false);
    setSignedDate("");
    setDateGuess(null);
    setError(null);
    if (!f) return;

    setChecking(true);
    try {
      const form = new FormData();
      form.set("file", f);
      const res = await fetch("/api/admin/project-leads/verify-contract", {
        method: "POST",
        body: form,
      });
      const j = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        analysis?: DocAnalysis;
        meetings?: MeetingCountGuess | null;
        signedDate?: SignedDateGuess | null;
        error?: string;
      };
      if (!res.ok || !j.ok || !j.analysis) {
        setError(
          j.error === "too_large"
            ? "That file is over 25 MB."
            : "Couldn't read the file. Try another.",
        );
        return;
      }
      setAnalysis(j.analysis);
      if (j.meetings) {
        setGuess(j.meetings);
        setCount(String(j.meetings.count));
      }
      if (j.signedDate) {
        setDateGuess(j.signedDate);
        setSignedDate(j.signedDate.date);
      }
    } catch {
      setError("Couldn't check the file — network error.");
    } finally {
      setChecking(false);
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setError("A signed contract is required to open an engagement.");
      return;
    }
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
          startedAt: signedDate,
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

      // Everything after this point is a follow-up step. A failure in any
      // of them must not read as "the lead failed" — it exists — so they
      // surface as warnings pointing at the lead page.
      const warnings: string[] = [];

      const form = new FormData();
      form.set("file", file);
      form.set("label", "contract");
      const up = await fetch(`/api/admin/project-leads/${leadId}/docs`, {
        method: "POST",
        body: form,
      }).catch(() => null);
      if (!up || !up.ok) {
        warnings.push("the contract couldn't be attached");
      }

      if (planned > 0) {
        const plan = await fetch(
          `/api/admin/project-leads/${leadId}/meetings`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "set_plan", count: planned }),
          },
        ).catch(() => null);
        if (!plan || !plan.ok) {
          warnings.push("the session tracker couldn't be created");
        } else if (firstDate && firstTime) {
          // The plan's own ids come back from the server, so the first
          // session is fetched rather than guessed at.
          const fresh = await fetch(
            `/api/admin/project-leads/${leadId}/meetings/first`,
          ).catch(() => null);
          const fj = (await fresh?.json().catch(() => ({}))) as {
            meetingId?: string;
          };
          if (fj?.meetingId) {
            await fetch(
              `/api/admin/project-leads/${leadId}/meetings/${fj.meetingId}`,
              {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  action: "schedule",
                  scheduledAt: `${firstDate}T${firstTime}:00+08:00`,
                }),
              },
            ).catch(() => null);
          } else {
            warnings.push("the first session couldn't be scheduled");
          }
        }
      }

      if (warnings.length) {
        setAttachWarning(
          `The lead was created, but ${warnings.join(" and ")}. You can fix that from the lead page.`,
        );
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
          The signed contract opens it — the session plan and everything
          billed against the engagement are read from there.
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
                  {customerName || "Your customer"} has been invited
                  {planned > 0 ? `, with ${planned} sessions planned` : ""}.
                </p>

                {attachWarning ? (
                  <p className="mx-auto mt-4 max-w-md rounded-2xl bg-gold-500/15 px-4 py-3 text-xs text-cocoa-900">
                    {attachWarning}
                  </p>
                ) : null}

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

                {/* ─── Contract ────────────────────────────────────── */}
                <fieldset className="rounded-2xl border border-dashed border-maroon-700/30 bg-bone-50/60 p-5">
                  <legend className="px-2 text-xs font-semibold uppercase tracking-[0.18em] text-ink-400">
                    Attach the signed contract (required)
                  </legend>

                  <input
                    ref={fileInputRef}
                    type="file"
                    onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
                    aria-label="Attach the signed contract"
                    className="mt-1 block w-full cursor-pointer rounded-2xl border border-ink-900/10 bg-white px-4 py-3 text-sm text-ink-900 file:mr-4 file:cursor-pointer file:rounded-full file:border-0 file:bg-maroon-800 file:px-4 file:py-1.5 file:text-xs file:font-semibold file:uppercase file:tracking-wider file:text-cream-50 hover:file:bg-maroon-700"
                  />
                  <p className="mt-2 text-[0.7rem] text-ink-400">
                    Max 25 MB. PDF, DOCX, PPTX, XLSX. It&rsquo;s read on
                    upload to confirm it&rsquo;s a contract.
                  </p>

                  {checking ? (
                    <p className="mt-3 text-xs text-ink-400">
                      Reading the document…
                    </p>
                  ) : null}

                  {analysis ? (
                    <ContractVerdict
                      analysis={analysis}
                      guess={guess}
                      overridden={overrideWarning}
                      onOverride={() => setOverrideWarning(true)}
                    />
                  ) : null}

                  {analysis && (contractOk || overrideWarning) ? (
                    <SignedDateField
                      value={signedDate}
                      onChange={setSignedDate}
                      guess={dateGuess}
                    />
                  ) : null}

                  {file ? (
                    <button
                      type="button"
                      onClick={() => {
                        setFile(null);
                        setAnalysis(null);
                        setGuess(null);
                        setOverrideWarning(false);
                        setSignedDate("");
                        setDateGuess(null);
                        if (fileInputRef.current) fileInputRef.current.value = "";
                      }}
                      className="mt-3 inline-flex items-center gap-1 text-[0.65rem] uppercase tracking-[0.18em] text-ink-400 transition hover:text-maroon-800"
                    >
                      <IconClose className="h-3 w-3" />
                      Remove {file.name}
                    </button>
                  ) : null}
                </fieldset>

                {/* ─── Meeting plan ────────────────────────────────── */}
                {contractOk || overrideWarning ? (
                  <MeetingPlanBuilder
                    count={count}
                    setCount={setCount}
                    guess={guess}
                    planned={planned}
                    firstDate={firstDate}
                    setFirstDate={setFirstDate}
                    firstTime={firstTime}
                    setFirstTime={setFirstTime}
                  />
                ) : null}

                {error ? <p className="text-xs text-maroon-800">{error}</p> : null}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-cocoa-700/10 pt-5">
                  <p className="inline-flex items-center gap-2 text-xs text-ink-400">
                    <IconBriefcase className="h-4 w-4" />
                    Creating a lead is recorded in the activity log.
                  </p>
                  <button
                    type="submit"
                    disabled={state === "saving" || !canSubmit}
                    className="btn-primary disabled:opacity-40"
                  >
                    {state === "saving"
                      ? "Creating…"
                      : planned > 0
                        ? `Create lead & plan ${planned} sessions`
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

/* ─── The contract verdict ───────────────────────────────────────────── */

function ContractVerdict({
  analysis,
  guess,
  overridden,
  onOverride,
}: {
  analysis: DocAnalysis;
  guess: MeetingCountGuess | null;
  overridden: boolean;
  onOverride: () => void;
}) {
  const ok = analysis.label === "contract";

  return (
    <div
      className={cn(
        "mt-4 rounded-2xl border p-4",
        ok
          ? "border-cocoa-700/15 bg-cream-50"
          : "border-maroon-700/40 bg-maroon-50",
      )}
    >
      <p
        className={cn(
          "text-xs font-semibold uppercase tracking-[0.12em]",
          ok ? "text-cocoa-700" : "text-maroon-800",
        )}
      >
        {ok ? "Reads like a contract" : "This doesn’t look like a contract"}
      </p>

      <p className="mt-1.5 text-sm text-ink-900">
        {ok
          ? guess
            ? `It mentions ${guess.count} sessions.`
            : "No session count found in the text — set one below."
          : analysis.mismatch?.message ??
            "A signed contract is what opens an engagement. Check the file."}
      </p>

      <p className="mt-1.5 text-xs text-ink-400">
        {analysis.reasons.join(" · ")} · {analysis.confidence} confidence
        {analysis.source === "llm" ? " · Claude" : " · rules"}
      </p>

      {analysis.read === "none" ? (
        <p className="mt-1 text-xs italic text-ink-400">
          Based on the filename only — the contents couldn’t be read.
        </p>
      ) : null}

      {/* The check is a warning, not a lock. It reads filenames and text,
          and it will be wrong sometimes — a scanned contract is
          unreadable to it. The admin is the one who knows, so they can
          proceed; they just have to say so deliberately. */}
      {!ok && !overridden ? (
        <button
          type="button"
          onClick={onOverride}
          className="mt-3 rounded-full border border-maroon-700/40 px-3.5 py-1.5 text-xs text-maroon-800 transition hover:bg-maroon-100"
        >
          It is a contract — continue anyway
        </button>
      ) : null}

      {!ok && overridden ? (
        <p className="mt-3 text-xs font-medium text-maroon-800">
          Continuing — this is filed as the contract.
        </p>
      ) : null}
    </div>
  );
}

/* ─── When it was signed ─────────────────────────────────────────────── */

/**
 * The contract's signing date, which the lead shows as its date started.
 * Filled in from the contract when the date could be read, with the words
 * it came from; when it couldn't, the form says so plainly and the admin
 * enters it. Either way the field stays editable — the admin has the
 * signed copy in hand and the final say.
 */
function SignedDateField({
  value,
  onChange,
  guess,
}: {
  value: string;
  onChange: (v: string) => void;
  guess: SignedDateGuess | null;
}) {
  const id = React.useId();
  // A signed contract was signed on or before today.
  const today = React.useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }, []);

  return (
    <div className="mt-4 rounded-2xl border border-cocoa-700/15 bg-cream-50 p-4">
      <label
        htmlFor={id}
        className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-400"
      >
        Date the contract was signed
      </label>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <input
          id={id}
          type="date"
          value={value}
          max={today}
          required
          onChange={(e) => onChange(e.target.value)}
          className="rounded-full border border-ink-900/10 bg-white px-4 py-2 text-sm text-ink-900 outline-none transition focus:border-maroon-700"
        />
        {guess && value !== guess.date ? (
          <button
            type="button"
            onClick={() => onChange(guess.date)}
            className="text-xs text-maroon-800 underline"
          >
            Use {longDate(guess.date)} from the contract
          </button>
        ) : null}
      </div>

      {guess ? (
        <p className="mt-2 text-xs italic text-ink-400">
          Read from “{guess.evidence}”
        </p>
      ) : (
        <p className="mt-2 text-xs text-maroon-800">
          Can&rsquo;t read the date in the contract. Enter the date it was
          signed.
        </p>
      )}
      <p className="mt-1 text-[0.7rem] text-ink-400">
        Shown on the lead as its date started.
      </p>
    </div>
  );
}

function longDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

/* ─── The plan ───────────────────────────────────────────────────────── */

function MeetingPlanBuilder({
  count,
  setCount,
  guess,
  planned,
  firstDate,
  setFirstDate,
  firstTime,
  setFirstTime,
}: {
  count: string;
  setCount: (v: string) => void;
  guess: MeetingCountGuess | null;
  planned: number;
  firstDate: string;
  setFirstDate: (v: string) => void;
  firstTime: string;
  setFirstTime: (v: string) => void;
}) {
  return (
    <fieldset className="rounded-2xl border border-cocoa-700/15 bg-bone-50/60 p-5">
      <legend className="px-2 text-xs font-semibold uppercase tracking-[0.18em] text-ink-400">
        Session Tracker
      </legend>

      {guess ? (
        <div className="rounded-2xl bg-maroon-50 p-3.5">
          <p className="text-sm text-ink-900">
            The contract mentions{" "}
            <span className="font-semibold">{guess.count} sessions</span>. Set
            that as the plan?
          </p>
          <p className="mt-1 text-xs italic text-ink-400">
            Read from “{guess.evidence}”
          </p>
        </div>
      ) : (
        <p className="text-sm text-ink-400">
          No session count could be read from the contract. Enter how many it
          bought.
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <label className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-400">
          Sessions
        </label>
        <input
          type="number"
          min={1}
          max={200}
          value={count}
          onChange={(e) => setCount(e.target.value)}
          placeholder="e.g. 10"
          className="w-24 rounded-full border border-ink-900/10 bg-white px-4 py-2 text-sm text-ink-900 outline-none transition focus:border-maroon-700"
        />
        {guess && Number(count) !== guess.count ? (
          <button
            type="button"
            onClick={() => setCount(String(guess.count))}
            className="text-xs text-maroon-800 underline"
          >
            Use {guess.count} from the contract
          </button>
        ) : null}
      </div>

      {/* The plan as it will exist. Shown because "10" is a number and
          "1st … 10th meeting" is a commitment, and the second is the one
          being made. */}
      {planned > 0 ? (
        <div className="mt-4 rounded-2xl border border-cocoa-700/10 bg-cream-50 p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-400">
            {planned} {planned === 1 ? "session" : "sessions"} will be created
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {Array.from({ length: Math.min(planned, 12) }, (_, i) => (
              <span
                key={i}
                className="rounded-full bg-bone-100 px-2.5 py-1 text-[0.65rem] text-cocoa-700"
              >
                {ordinal(i + 1)}
              </span>
            ))}
            {planned > 12 ? (
              <span className="px-1 py-1 text-[0.65rem] text-ink-400">
                +{planned - 12} more
              </span>
            ) : null}
          </div>

          <div className="mt-4 border-t border-cocoa-700/10 pt-4">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-400">
              First session (optional)
            </p>
            <p className="mt-1 text-xs text-ink-400">
              Set it now if a date was agreed. If not, leave it — you can book
              it from the lead&rsquo;s calendar.
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <input
                type="date"
                value={firstDate}
                onChange={(e) => setFirstDate(e.target.value)}
                className="rounded-full border border-ink-900/10 bg-white px-4 py-2 text-sm text-ink-900 outline-none focus:border-maroon-700"
              />
              <select
                value={firstTime}
                onChange={(e) => setFirstTime(e.target.value)}
                className="rounded-full border border-ink-900/10 bg-white px-4 py-2 text-sm text-ink-900 outline-none focus:border-maroon-700"
              >
                <option value="">Time…</option>
                {["08:00", "09:00", "10:00", "11:00", "13:00", "14:00", "15:00", "16:00"].map(
                  (t) => (
                    <option key={t} value={t}>
                      {Number(t.slice(0, 2)) > 12
                        ? `${Number(t.slice(0, 2)) - 12}:00 PM`
                        : `${Number(t.slice(0, 2))}:00 AM`}
                    </option>
                  ),
                )}
              </select>
            </div>
          </div>
        </div>
      ) : null}
    </fieldset>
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
