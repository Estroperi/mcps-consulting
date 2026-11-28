"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Reveal } from "@/components/ui/Reveal";
import { cn } from "@/lib/utils";
import type {
  ContractDetails,
  DocAnalysis,
  MeetingCountGuess,
  ProposalDetails,
  SignedDateGuess,
} from "@/lib/clairea/documents";
import type { FormatCheck } from "@/lib/clairea/contract-format";
import { ordinal } from "@/lib/meetings";
import { CalendarPopover, DateField, hourLabel } from "@/components/ui/CreamCalendar";
import { formatManila, manilaInstant, manilaYmd } from "@/lib/time/manila";
import {
  IconChevronLeft,
  IconArrowRight,
  IconCheck,
  IconBriefcase,
  IconCalendar,
  IconClose,
  IconSearch,
} from "@/components/icons/Icon";

/** A registered customer the project can be opened for. */
export type CustomerOption = {
  id: string;
  name: string;
  email: string;
  organization: string | null;
};

/** Which details came off the contract, and the words they came from. */
type ReadKey =
  | "title"
  | "organization"
  | "customer"
  | "contactPerson"
  | "contactPosition"
  | "address"
  | "proposalDate"
  | "investment"
  | "paymentTerms"
  | "scope";
type ReadFrom = Partial<Record<ReadKey, string>>;

/**
 * Create-a-lead form, shared by the Admin and Finance consoles.
 *
 * `basePath` is the only difference between the two: the endpoint and
 * the guard are identical (see canEditLeads), so the form should not be
 * duplicated just to change where "back" points. Both consoles reach it,
 * but only an admin gets past the guard behind it.
 *
 * The contract comes first (client, 9 October 2026). It is required, it
 * is checked before anything is created, and what can be read off it —
 * the client's company, the customer's email, the engagement's name, the
 * signing date, the session count — fills the form in. Whatever it can't
 * tell us, the admin encodes by hand. Everything downstream hangs off the
 * contract — the session count, the progress figure, the invoices raised
 * against the engagement — so the moment to catch the wrong file is while
 * it can still be swapped, not after a lead has been built around it.
 *
 * The customer is the contact person's registered account (client, 11
 * October 2026): the contact person is searched among the registered
 * users — matched from the contract's first and last name when it can be —
 * and picking one fills in their registered email. The email can also be
 * typed; either way it has to belong to a registered customer, so the
 * project lands on an account that can open it.
 */
export function NewLeadForm({
  basePath,
  customers = [],
}: {
  basePath: string;
  customers?: CustomerOption[];
}) {
  const router = useRouter();
  const [title, setTitle] = React.useState("");
  const [registeredEmail, setRegisteredEmail] = React.useState("");
  const customer =
    customers.find((c) => c.email.toLowerCase() === registeredEmail.trim().toLowerCase()) ?? null;
  const customerName = customer?.name ?? "";
  const [organization, setOrganization] = React.useState("");
  const [readFrom, setReadFrom] = React.useState<ReadFrom>({});
  const [summary, setSummary] = React.useState("");
  // What the contract says beyond the basics (client, 10 October 2026,
  // from the sample contract) — all required.
  const [contactPerson, setContactPerson] = React.useState("");
  const [contactPosition, setContactPosition] = React.useState("");
  const [companyAddress, setCompanyAddress] = React.useState("");
  const [proposalDate, setProposalDate] = React.useState("");
  const [investment, setInvestment] = React.useState("");
  const [paymentTerms, setPaymentTerms] = React.useState("");
  const [state, setState] = React.useState<"idle" | "saving" | "ok" | "err">("idle");
  const [error, setError] = React.useState<string | null>(null);
  const [createdId, setCreatedId] = React.useState<string | null>(null);
  const [attachWarning, setAttachWarning] = React.useState<string | null>(null);

  // The contract, and what reading it turned up.
  const [file, setFile] = React.useState<File | null>(null);
  const [checking, setChecking] = React.useState(false);
  const [analysis, setAnalysis] = React.useState<DocAnalysis | null>(null);
  const [guess, setGuess] = React.useState<MeetingCountGuess | null>(null);
  /** Nothing in the file could be read — a scan or a photo. */
  const [unreadable, setUnreadable] = React.useState(false);
  // MCPS's format or no project (client, 28 November 2026): how close the
  // file is to the Twinbee proposal letter, and the server's signed pass
  // when it's close enough.
  const [format, setFormat] = React.useState<FormatCheck | null>(null);
  const [contractPass, setContractPass] = React.useState<string | null>(null);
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
  // Read, whatever the classifier thinks of it: the client asked for the
  // "doesn't look like a contract" warning to go (10 October 2026).
  const read = Boolean(file) && !checking && analysis !== null;
  // Everything after the upload opens only for a contract in the format.
  const checked = read && format?.ok === true && Boolean(contractPass);
  const investmentOk = Number(investment.replace(/[^\d.]/g, "")) > 0;
  const canSubmit =
    checked &&
    Boolean(signedDate) &&
    Boolean(customer) &&
    [title, organization, summary, contactPerson, contactPosition, companyAddress, proposalDate, paymentTerms].every(
      (v) => v.trim(),
    ) &&
    investmentOk;

  /** Forget what the last contract filled in — a new file reads afresh. */
  function clearRead() {
    if (readFrom.title) setTitle("");
    if (readFrom.organization) setOrganization("");
    if (readFrom.customer) setRegisteredEmail("");
    if (readFrom.contactPerson) setContactPerson("");
    if (readFrom.contactPosition) setContactPosition("");
    if (readFrom.address) setCompanyAddress("");
    if (readFrom.proposalDate) setProposalDate("");
    if (readFrom.investment) setInvestment("");
    if (readFrom.paymentTerms) setPaymentTerms("");
    if (readFrom.scope) setSummary("");
    setReadFrom({});
    setFormat(null);
    setContractPass(null);
  }

  /** Fill the form from what the contract said. */
  function applyDetails(
    d: ContractDetails,
    p: ProposalDetails | null,
    description: { value: string; evidence: string } | null,
  ) {
    const read: ReadFrom = {};
    const take = (key: ReadKey, field: { value: string; evidence: string } | null | undefined, set: (v: string) => void) => {
      if (!field) return;
      set(field.value);
      read[key] = field.evidence;
    };
    take("title", p?.title ?? d.title, setTitle);
    take("organization", d.organization ?? p?.company, setOrganization);
    take("contactPerson", p?.contactPerson, setContactPerson);
    take("contactPosition", p?.contactPosition, setContactPosition);
    take("address", p?.address, setCompanyAddress);
    take("proposalDate", p?.proposalDate, setProposalDate);
    take("paymentTerms", p?.paymentTerms, setPaymentTerms);
    // The paragraph under the project's name, in XYZ Company's shape;
    // the interventions as listed when it couldn't be written.
    take("scope", description ?? p?.scope, setSummary);
    if (p?.investment) {
      setInvestment(String(p.investment.amount));
      read.investment = p.investment.evidence;
    }

    // The registered email: one in the contract that belongs to a
    // registered customer; else the account whose first and last name the
    // contract's contact person carries; else the one registered customer
    // whose company the contract names. None found: typed by hand.
    const norm = (v: string | null | undefined) => (v ?? "").toLowerCase().replace(/[.,]/g, "").replace(/\s+/g, " ").trim();
    const byEmail = customers.find((c) => d.emails.includes(c.email.toLowerCase()));
    const signatory = norm(p?.contactPerson?.value);
    const byName = signatory
      ? customers.filter((c) => {
          const parts = norm(c.name).split(" ").filter((w) => w.length > 1);
          return parts.length >= 2 && parts.every((w) => signatory.split(" ").includes(w));
        })
      : [];
    const org = norm(d.organization?.value ?? p?.company?.value);
    const byOrg = org ? customers.filter((c) => norm(c.organization) === org) : [];
    const match = byEmail ?? (byName.length === 1 ? byName[0] : byOrg.length === 1 ? byOrg[0] : null);
    if (match) {
      setRegisteredEmail(match.email);
      read.customer = byEmail
        ? `${byEmail.email}, written in the contract`
        : byName.length === 1
          ? `${p?.contactPerson?.value}, who signs for the client`
          : `${match.organization}, named in the contract`;
      if (!read.organization && match.organization) setOrganization(match.organization);
    }
    setReadFrom(read);
  }

  async function pickFile(f: File | null) {
    setFile(f);
    setAnalysis(null);
    setGuess(null);
    setUnreadable(false);
    setSignedDate("");
    setDateGuess(null);
    setError(null);
    clearRead();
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
        details?: ContractDetails;
        proposal?: ProposalDetails;
        description?: { value: string; evidence: string } | null;
        unreadable?: boolean;
        format?: FormatCheck;
        contractPass?: string | null;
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
      setFormat(j.format ?? null);
      setContractPass(j.contractPass ?? null);
      if (j.meetings) {
        setGuess(j.meetings);
        setCount(String(j.meetings.count));
      }
      if (j.signedDate) {
        setDateGuess(j.signedDate);
        setSignedDate(j.signedDate.date);
      }
      setUnreadable(Boolean(j.unreadable));
      if (j.details) applyDetails(j.details, j.proposal ?? null, j.description ?? null);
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
    if (!customer) {
      setError("The registered email has to belong to a registered customer.");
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
          customerName: customer.name,
          customerEmail: customer.email,
          organization,
          summary,
          startedAt: signedDate,
          contractPass,
          contract: {
            contactPerson,
            contactPosition,
            companyAddress,
            proposalDate,
            investmentAmount: investment,
            paymentTerms,
          },
        }),
      });
      const j = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        lead?: { id: string };
        contractSaved?: boolean;
        error?: string;
      };
      if (!res.ok || !j.ok || !j.lead) {
        setState("err");
        setError(
          j.error === "forbidden"
            ? "You don't have permission to create leads."
            : j.error === "not_registered"
              ? "That email isn't a registered customer's — check the registered email."
              : j.error === "contract_format"
                ? "The contract isn't in MCPS's proposal-letter format. Attach the signed proposal letter."
              : j.error === "missing_contract_fields"
                ? "Fill in every contract detail — the contact person, position, address, proposal date, investment and terms of payment."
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
      if (j.contractSaved === false) {
        warnings.push("the contract's details weren't kept (run migration 030 in Supabase)");
      }

      const form = new FormData();
      form.set("file", file);
      form.set("label", "contract");
      if (contractPass) form.set("contractPass", contractPass);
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
          className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.1em] text-maroon-800 transition hover:text-maroon-700"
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
                {/* ─── 1. The contract ──────────────────────────────── */}
                <fieldset className="rounded-2xl border border-dashed border-maroon-700/30 bg-bone-50/60 p-5">
                  <legend className="px-2 text-xs font-semibold uppercase tracking-[0.1em] text-ink-400">
                    Step 1 · Attach the signed contract (required)
                  </legend>

                  <input
                    ref={fileInputRef}
                    type="file"
                    onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
                    aria-label="Attach the signed contract"
                    className="mt-1 block w-full cursor-pointer rounded-2xl border border-ink-900/10 bg-white px-4 py-3 text-sm text-ink-900 file:mr-4 file:cursor-pointer file:rounded-full file:border-0 file:bg-maroon-800 file:px-4 file:py-1.5 file:text-xs file:font-semibold file:uppercase file:tracking-wider file:text-cream-50 hover:file:bg-maroon-700"
                  />
                  <p className="mt-2 text-[0.7rem] text-ink-400">
                    Max 25 MB. PDF or DOCX. It has to be MCPS&rsquo;s signed
                    proposal letter (the same format as the Twinbee letter):
                    it&rsquo;s checked on upload, then read to fill in the
                    project details below.
                  </p>

                  {checking ? (
                    <p className="mt-3 text-xs text-ink-400">
                      Reading the document…
                    </p>
                  ) : null}

                  {read && format ? <FormatCard format={format} /> : null}

                  {checked ? (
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
                        setUnreadable(false);
                        setSignedDate("");
                        setDateGuess(null);
                        clearRead();
                        if (fileInputRef.current) fileInputRef.current.value = "";
                      }}
                      className="mt-3 inline-flex items-center gap-1 text-[0.72rem] uppercase tracking-[0.1em] text-ink-400 transition hover:text-maroon-800"
                    >
                      <IconClose className="h-3 w-3" />
                      Remove {file.name}
                    </button>
                  ) : null}
                </fieldset>

                {/* ─── 2. The project, filled in from the contract ───── */}
                {checked ? (
                  <fieldset className="rounded-2xl border border-cocoa-700/15 bg-bone-50/60 p-5">
                    <legend className="px-2 text-xs font-semibold uppercase tracking-[0.1em] text-ink-400">
                      Step 2 · Project details
                    </legend>
                    <div className="space-y-5">
                      <ReadSummary readFrom={readFrom} />

                      <Field
                        label="Engagement title"
                        value={title}
                        onChange={setTitle}
                        required
                        placeholder="Mariposa Group · Leadership academy rollout"
                        readFrom={title ? readFrom.title : undefined}
                      />
                      {/* Contact person beside their registered email,
                          then position beside organization (client, 11
                          October 2026). */}
                      <div className="grid gap-4 sm:grid-cols-2">
                        <ContactPersonField
                          customers={customers}
                          value={contactPerson}
                          onChange={setContactPerson}
                          readFrom={contactPerson ? readFrom.contactPerson : undefined}
                          onPick={(c) => {
                            setContactPerson(c.name);
                            setRegisteredEmail(c.email);
                            setReadFrom(({ customer: _drop, contactPerson: _cp, ...rest }) => rest);
                            // The company comes with the person unless the
                            // contract already named it.
                            if (c.organization && !organization.trim()) {
                              setOrganization(c.organization);
                            }
                          }}
                        />
                        <RegisteredEmailField
                          value={registeredEmail}
                          onChange={(v) => {
                            setRegisteredEmail(v);
                            setReadFrom(({ customer: _drop, ...rest }) => rest);
                          }}
                          customer={customer}
                          readFrom={customer ? readFrom.customer : undefined}
                        />
                      </div>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Field
                          label="Position"
                          value={contactPosition}
                          onChange={setContactPosition}
                          required
                          placeholder="President"
                          readFrom={contactPosition ? readFrom.contactPosition : undefined}
                        />
                        <Field
                          label="Organization"
                          value={organization}
                          onChange={setOrganization}
                          required
                          readFrom={organization ? readFrom.organization : undefined}
                        />
                      </div>
                      <Field
                        label="Company address"
                        value={companyAddress}
                        onChange={setCompanyAddress}
                        required
                        readFrom={companyAddress ? readFrom.address : undefined}
                      />
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <span className="text-xs font-semibold uppercase tracking-[0.1em] text-ink-400">
                            Proposal date
                            <span aria-hidden className="ml-0.5 text-maroon-800">*</span>
                            {proposalDate && readFrom.proposalDate ? (
                              <FromContract evidence={readFrom.proposalDate} />
                            ) : null}
                          </span>
                          <DateField
                            value={proposalDate}
                            onChange={setProposalDate}
                            maxDay={manilaYmd()}
                            eyebrow="Proposal date"
                            className="mt-1.5 w-full"
                          />
                        </div>
                        <Field
                          label="Investment (₱, before taxes)"
                          value={investment}
                          onChange={setInvestment}
                          required
                          placeholder="610000"
                          readFrom={investment ? readFrom.investment : undefined}
                        />
                      </div>
                      <Field
                        label="Terms of payment"
                        value={paymentTerms}
                        onChange={setPaymentTerms}
                        multiline
                        rows={2}
                        required
                        placeholder={"60% upon contract signing\n40% after the last session"}
                        readFrom={paymentTerms ? readFrom.paymentTerms : undefined}
                      />
                      <Field
                        label="Project description"
                        value={summary}
                        onChange={setSummary}
                        multiline
                        rows={4}
                        required
                        placeholder="Leadership coaching program for XYZ Company. The scope includes 6 one-on-one sessions focused on … The project timeline runs from October 2026 to January 2027, …"
                        readFrom={summary ? readFrom.scope : undefined}
                        hint="Shown under the project's name. Written from the contract in one shape for every project: what the program is and for whom, what the scope includes, and when it runs — edit it as needed."
                      />
                    </div>
                  </fieldset>
                ) : (
                  <div className="rounded-2xl border border-cocoa-700/10 bg-bone-50/40 p-5">
                    <p className="text-xs font-semibold uppercase tracking-[0.1em] text-ink-400">
                      Step 2 · Project details
                    </p>
                    <p className="mt-1.5 text-sm text-ink-400">
                      {read && format && !format.ok
                        ? "Opens once the contract passes the format check above."
                        : "Attach the contract first — the details are read from it, and you only type in what it can’t tell us."}
                    </p>
                  </div>
                )}

                {/* ─── Meeting plan ────────────────────────────────── */}
                {checked ? (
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

  return (
    <div className="mt-4 rounded-2xl border border-cocoa-700/15 bg-cream-50 p-4">
      <label
        htmlFor={id}
        className="text-xs font-semibold uppercase tracking-[0.1em] text-ink-400"
      >
        Date the contract was signed
      </label>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        {/* The cream calendar of "Set a schedule", not the browser's white
            one (client, 11 October 2026). Signed on or before today. */}
        <DateField
          id={id}
          value={value}
          onChange={onChange}
          maxDay={manilaYmd()}
          eyebrow="Date the contract was signed"
          className="min-w-[14rem]"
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
      <legend className="px-2 text-xs font-semibold uppercase tracking-[0.1em] text-ink-400">
        Step 3 · Session Tracker
      </legend>

      {guess ? (
        <div className="rounded-2xl bg-maroon-50 p-3.5">
          <p className="text-sm text-ink-900">
            The contract mentions{" "}
            <span className="font-semibold">{guess.count} sessions</span>. Set
            that as the plan?
          </p>
          {/* The interventions it counted, one per line, when it added them up. */}
          {guess.evidence.includes("; ") ? (
            <ul className="mt-2 space-y-0.5 text-xs text-ink-700">
              {guess.evidence.split("; ").map((line) => (
                <li key={line} className="truncate">
                  {line}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-xs italic text-ink-400">Read from “{guess.evidence}”</p>
          )}
        </div>
      ) : (
        <p className="text-sm text-ink-400">
          No session count could be read from the contract. Enter how many it
          bought.
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <label className="text-xs font-semibold uppercase tracking-[0.1em] text-ink-400">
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
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-400">
            {planned} {planned === 1 ? "session" : "sessions"} will be created
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {Array.from({ length: Math.min(planned, 12) }, (_, i) => (
              <span
                key={i}
                className="rounded-full bg-bone-100 px-2.5 py-1 text-[0.72rem] text-cocoa-700"
              >
                {ordinal(i + 1)}
              </span>
            ))}
            {planned > 12 ? (
              <span className="px-1 py-1 text-[0.72rem] text-ink-400">
                +{planned - 12} more
              </span>
            ) : null}
          </div>

          <div className="mt-4 border-t border-cocoa-700/10 pt-4">
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-ink-400">
              First session (optional)
            </p>
            <p className="mt-1 text-xs text-ink-400">
              Set it now if a date was agreed. If not, leave it — you can book
              it from the lead&rsquo;s calendar.
            </p>
            <div className="mt-2.5">
              <FirstSessionPicker
                date={firstDate}
                time={firstTime}
                onChange={(d, t) => {
                  setFirstDate(d);
                  setFirstTime(t);
                }}
              />
            </div>
          </div>
        </div>
      ) : null}
    </fieldset>
  );
}

/**
 * The first session's date and time on the Session Tracker's own pop-up
 * calendar — a month, then the hours of the picked day (client, 11
 * October 2026).
 */
function FirstSessionPicker({
  date,
  time,
  onChange,
}: {
  date: string;
  /** "HH:MM", or "" when none is picked. */
  time: string;
  onChange: (date: string, time: string) => void;
}) {
  const [anchor, setAnchor] = React.useState<DOMRect | null>(null);
  const [open, setOpen] = React.useState(false);
  const hour = time ? Number(time.slice(0, 2)) : null;
  const picked = Boolean(date && time);
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={(e) => {
            setAnchor(e.currentTarget.getBoundingClientRect());
            setOpen(true);
          }}
          className={cn(
            "inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition",
            picked
              ? "border-maroon-700/30 bg-cream-50 text-ink-900 hover:border-maroon-700"
              : "border-maroon-700/30 bg-maroon-50 text-maroon-800 hover:border-maroon-700",
          )}
        >
          <IconCalendar className="h-4 w-4 text-maroon-800" />
          {picked
            ? `${formatManila(manilaInstant(date) ?? date, { weekday: "short", month: "short", day: "numeric", year: "numeric" })} · ${hourLabel(hour!)}`
            : "Pick the date and time"}
        </button>
        {picked ? (
          <button type="button" onClick={() => onChange("", "")} className="text-xs text-maroon-800 underline">
            Clear
          </button>
        ) : null}
      </div>
      {open ? (
        <CalendarPopover
          anchor={anchor}
          onClose={() => setOpen(false)}
          eyebrow="1st meeting"
          label="First session's date and time"
          value={{ day: date || null, hour }}
          withTime
          minDay={manilaYmd()}
          onConfirm={(day, h) => {
            if (h === null) return;
            onChange(day, `${String(h).padStart(2, "0")}:00`);
            setOpen(false);
          }}
          onClear={() => onChange("", "")}
        />
      ) : null}
    </>
  );
}

/* ─── What the contract filled in ────────────────────────────────────── */

const READ_NAMES: Record<ReadKey, string> = {
  title: "the engagement title",
  organization: "the organization",
  customer: "the registered email",
  contactPerson: "the contact person",
  contactPosition: "their position",
  address: "the address",
  proposalDate: "the proposal date",
  investment: "the investment",
  paymentTerms: "the terms of payment",
  scope: "the project description",
};

/** One line on what came off the contract and what's left to type. */
function ReadSummary({ readFrom }: { readFrom: ReadFrom }) {
  const keys = Object.keys(READ_NAMES) as ReadKey[];
  const got = keys.filter((k) => readFrom[k]);
  const missing = keys.filter((k) => !readFrom[k]);
  const list = (ks: ReadKey[]) =>
    ks.map((k) => READ_NAMES[k]).join(", ").replace(/, ([^,]*)$/, " and $1");
  return got.length === 0 ? (
    <p className="rounded-2xl bg-maroon-50 px-4 py-3 text-xs text-maroon-800">
      The system couldn&rsquo;t read the project details from this contract —
      encode them below.
    </p>
  ) : (
    <p className="rounded-2xl bg-cream-50 px-4 py-3 text-xs text-ink-700">
      <span className="font-semibold text-ink-900">Read from the contract:</span>{" "}
      {list(got)}. Check them.
      {missing.length > 0 ? (
        <>
          {" "}
          Couldn&rsquo;t read {list(missing)} — encode{" "}
          {missing.length === 1 ? "it" : "them"} below.
        </>
      ) : null}
    </p>
  );
}

function FromContract({ evidence }: { evidence: string }) {
  return (
    <span
      title={`Read from “${evidence}”`}
      className="ml-2 rounded-full bg-maroon-50 px-2 py-0.5 text-[0.7rem] font-bold tracking-[0.08em] text-maroon-800"
    >
      FROM THE CONTRACT
    </span>
  );
}

/* ─── The contact person and their registered account ────────────────── */

/**
 * The contact person, searched among the registered users as it's typed
 * — suggestions drop down like a browser's — and picking one fills in
 * their registered email (client, 11 October 2026). What the contract
 * says stays typed in when nobody registered matches.
 */
function ContactPersonField({
  customers,
  value,
  onChange,
  onPick,
  readFrom,
}: {
  customers: CustomerOption[];
  value: string;
  onChange: (v: string) => void;
  onPick: (c: CustomerOption) => void;
  readFrom?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const id = React.useId();
  // Words of two letters or more, honorifics and initials aside: "Mr. Jay
  // L. Po Fernandez" looks for Jay and Fernandez.
  const words = value
    .toLowerCase()
    .replace(/^(?:mr|ms|mrs|dr|atty|engr|prof)\.?\s+/, "")
    .split(/[\s.,]+/)
    .filter((w) => w.length > 1);
  const matches = words.length
    ? customers
        .filter((c) => {
          const hay = `${c.name} ${c.email}`.toLowerCase();
          return words.some((w) => hay.includes(w));
        })
        .sort((a, b) => score(b) - score(a))
        .slice(0, 8)
    : [];
  function score(c: CustomerOption) {
    const hay = `${c.name} ${c.email}`.toLowerCase();
    return words.filter((w) => hay.includes(w)).length;
  }

  return (
    <div className="relative">
      <label htmlFor={id} className="text-xs font-semibold uppercase tracking-[0.1em] text-ink-400">
        Contact person
        <span aria-hidden className="ml-0.5 text-maroon-800">*</span>
        {readFrom ? <FromContract evidence={readFrom} /> : null}
      </label>
      <div className="relative mt-1.5">
        <IconSearch className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
        <input
          id={id}
          type="text"
          value={value}
          autoComplete="off"
          required
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          // Long enough for a click on a suggestion to land first.
          onBlur={() => window.setTimeout(() => setOpen(false), 150)}
          placeholder="Search registered users by name"
          className="w-full rounded-2xl border border-ink-900/10 bg-white py-3 pl-11 pr-4 text-sm text-ink-900 outline-none transition focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10"
        />
      </div>
      {open && matches.length > 0 ? (
        <ul
          role="listbox"
          className="absolute z-20 mt-1.5 max-h-64 w-full overflow-y-auto rounded-2xl border border-cocoa-700/12 bg-cream-50 p-1.5 shadow-soft"
        >
          {matches.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                role="option"
                aria-selected={false}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onPick(c);
                  setOpen(false);
                }}
                className="block w-full rounded-xl px-3 py-2 text-left transition hover:bg-maroon-50"
              >
                <span className="block text-sm text-ink-900">{c.name}</span>
                <span className="block truncate text-xs text-ink-400">
                  {c.email}
                  {c.organization ? ` · ${c.organization}` : ""}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/**
 * The contact person's registered email — typed, not searched (the search
 * is on the contact person). It has to be a registered customer's: the
 * line under it says whose it is, or that it isn't one yet.
 */
function RegisteredEmailField({
  value,
  onChange,
  customer,
  readFrom,
}: {
  value: string;
  onChange: (v: string) => void;
  customer: CustomerOption | null;
  readFrom?: string;
}) {
  const id = React.useId();
  const typed = value.trim().length > 0;
  return (
    <div>
      <label htmlFor={id} className="text-xs font-semibold uppercase tracking-[0.1em] text-ink-400">
        Registered email
        <span aria-hidden className="ml-0.5 text-maroon-800">*</span>
        {readFrom ? <FromContract evidence={readFrom} /> : null}
      </label>
      <input
        id={id}
        type="email"
        value={value}
        required
        autoComplete="off"
        onChange={(e) => onChange(e.target.value)}
        placeholder="name@company.com"
        className={cn(
          "mt-1.5 w-full rounded-2xl border bg-white px-4 py-3 text-sm text-ink-900 outline-none transition focus:ring-4 focus:ring-maroon-700/10",
          typed && !customer ? "border-maroon-700/50 focus:border-maroon-700" : "border-ink-900/10 focus:border-maroon-700",
        )}
      />
      {customer ? (
        <p className="mt-1.5 inline-flex items-center gap-1.5 text-[0.7rem] text-emerald-800">
          <IconCheck className="h-3.5 w-3.5" />
          {customer.name}&rsquo;s account
          {customer.organization ? ` · ${customer.organization}` : ""}
        </p>
      ) : typed ? (
        <p className="mt-1.5 text-[0.7rem] text-maroon-800">
          Not a registered customer&rsquo;s email — they need an account first (Register page).
        </p>
      ) : (
        <p className="mt-1.5 text-[0.7rem] text-ink-400">
          Filled in when the contact person is found among the registered users.
        </p>
      )}
    </div>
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
  readFrom,
  hint,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  multiline?: boolean;
  rows?: number;
  required?: boolean;
  placeholder?: string;
  /** The contract's words, when this value was read off it. */
  readFrom?: string;
  /** A line under the field. */
  hint?: string;
}) {
  const id = React.useId();
  const Element = (multiline ? "textarea" : "input") as "input" | "textarea";
  return (
    <label htmlFor={id} className="block">
      <span className="text-xs font-semibold uppercase tracking-[0.1em] text-ink-400">
        {label}
        {required ? <span aria-hidden className="ml-0.5 text-maroon-800">*</span> : null}
        {readFrom ? <FromContract evidence={readFrom} /> : null}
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
      {hint ? <span className="mt-1.5 block text-[0.7rem] text-ink-400">{hint}</span> : null}
    </label>
  );
}

/* ─── Is it in MCPS's format? ────────────────────────────────────────── */

/**
 * The format check, as a checklist (client, 28 November 2026). Passing
 * opens the rest of the form; failing says what's missing, so the
 * Consultant knows it's the wrong file rather than a broken form.
 */
function FormatCard({ format }: { format: FormatCheck }) {
  const ok = format.ok;
  return (
    <div
      role={ok ? "status" : "alert"}
      className={cn(
        "mt-4 rounded-2xl border p-4",
        ok ? "border-emerald-600/30 bg-emerald-50/70" : "border-maroon-700/30 bg-maroon-50/70",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className={cn("inline-flex items-center gap-2 text-sm font-semibold", ok ? "text-emerald-900" : "text-maroon-800")}>
          {ok ? <IconCheck className="h-4 w-4" /> : <IconClose className="h-4 w-4" />}
          {ok ? "In MCPS's contract format" : "Not in MCPS's contract format"}
        </p>
        <span
          className={cn(
            "rounded-full px-2.5 py-0.5 text-[0.72rem] font-bold tabular-nums",
            ok ? "bg-emerald-700 text-white" : "bg-maroon-800 text-cream-50",
          )}
          title={`${format.needed}% needed`}
        >
          {format.similarity}% similar
        </span>
      </div>
      {format.reason ? <p className="mt-1.5 text-xs text-maroon-800">{format.reason}</p> : null}
      {!format.unreadable ? (
        <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
          {format.parts.map((p) => (
            <li key={p.id} className="flex items-start gap-2 text-xs" title={p.evidence ? `Found: “${p.evidence}”` : `e.g. ${p.example}`}>
              <span
                aria-hidden
                className={cn(
                  "mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full text-[0.6rem] font-bold",
                  p.found === 1
                    ? "bg-emerald-700 text-white"
                    : p.found === 0.5
                      ? "bg-gold-500 text-cocoa-900"
                      : "bg-maroon-800/15 text-maroon-800",
                )}
              >
                {p.found === 1 ? "✓" : p.found === 0.5 ? "~" : "✕"}
              </span>
              <span className={p.found === 0 ? "text-ink-400" : "text-ink-900"}>
                {p.label}
                <span className="sr-only">
                  {p.found === 1 ? ": found" : p.found === 0.5 ? ": partly found" : ": missing"}
                </span>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      <p className="mt-3 text-[0.7rem] text-ink-400">
        {ok
          ? format.decidedBy === "rules+ai"
            ? "Close to the Twinbee proposal letter; the AI check confirmed it's the same format."
            : "Matched against MCPS's proposal letter (the Twinbee format). Wording can differ; the parts have to be there."
          : "Upload the signed proposal letter: a date, the client's name and position, what MCPS proposes, the investment cost, the terms of payment, and the Agreed and Approved by block."}
      </p>
    </div>
  );
}
