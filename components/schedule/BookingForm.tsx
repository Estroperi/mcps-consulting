"use client";

import * as React from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { IconArrowRight, IconCheck, IconCalendar, IconClock } from "@/components/icons/Icon";
import { cn } from "@/lib/utils";
import { SESSION_OPTIONS, type SessionType } from "@/lib/pricing";

interface BookingFormProps {
  date: Date | null;
  /** Up to 3 time choices, in pick order. */
  times: string[];
  onReset: () => void;
  /** Called when the slot was already taken — frontend should refresh slots. */
  onConflict?: () => void;
  /** Called after a successful booking so the parent can refresh slots too. */
  onSuccess?: () => void;
}

type Status = "idle" | "loading" | "ok" | "conflict" | "error";

export function BookingForm({
  date,
  times,
  onReset,
  onConflict,
  onSuccess,
}: BookingFormProps) {
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [org, setOrg] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [sessionType, setSessionType] = React.useState<SessionType>("discovery");
  const [status, setStatus] = React.useState<Status>("idle");
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [signedIn, setSignedIn] = React.useState(false);

  // Prefill from the session when there is one. Beyond saving typing,
  // it's what keeps the request attached to the right account: a
  // mistyped email used to mean the booking never showed up on the
  // customer's own dashboard.
  React.useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (cancelled || !j?.user) return;
        setSignedIn(true);
        setName((v) => v || (j.user.name ?? ""));
        setEmail((v) => v || (j.user.email ?? ""));
      })
      .catch(() => {
        /* guests book fine without this */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const ready =
    Boolean(date) && times.length > 0 && Boolean(name) && /.+@.+\..+/.test(email);

  async function submitBooking() {
    if (!ready || !date || times.length === 0) return;
    setStatus("loading");
    setErrorMsg(null);

    // Primary slot = user's first pick. Alternates are prepended to notes
    // so the admin can confirm a fallback if the primary doesn't work.
    const [primary, ...alternates] = times;
    const altLine =
      alternates.length > 0
        ? `Also OK: ${alternates.map(to12h).join(", ")}.\n\n`
        : "";
    const composedNotes = `${altLine}${notes}`.trim();

    try {
      const res = await fetch("/api/schedule/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: date.toISOString(),
          time: primary,
          type: sessionType,
          name,
          email,
          org: org || undefined,
          notes: composedNotes || undefined,
        }),
      });
      const j = await res.json().catch(() => ({}));

      if (res.ok && j.ok) {
        setStatus("ok");
        onSuccess?.();
        return;
      }

      if (res.status === 409) {
        setStatus("conflict");
        setErrorMsg(j?.error ?? "That slot was just taken.");
        onConflict?.();
        return;
      }

      setStatus("error");
      setErrorMsg(j?.error ?? "Something went wrong. Please try again.");
    } catch {
      setStatus("error");
      setErrorMsg("Network error. Please try again.");
    }
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready) return;
    void submitBooking();
  }

  if (status === "ok") {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        className="rounded-3xl border border-maroon-700/15 bg-cream-50 p-8 text-center"
      >
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-gold-500 text-cocoa-900">
          <IconClock className="h-7 w-7" />
        </div>
        <span className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-gold-500/20 px-3 py-1 text-[0.62rem] font-bold uppercase tracking-[0.18em] text-cocoa-900">
          Pending confirmation
        </span>
        <h3 className="mt-3 font-display text-2xl text-ink-900">
          Request received.
        </h3>
        <p className="mt-2 text-ink-400">
          We&rsquo;ve sent an acknowledgement to{" "}
          <span className="font-medium text-ink-900">{email}</span>. Coach
          Tina&rsquo;s team reviews every request — you&rsquo;ll be emailed once
          it&rsquo;s approved, along with the meeting link.
        </p>
        {signedIn ? (
          <Link href="/dashboard/appointments" className="btn-primary mt-6">
            Track this appointment
            <IconArrowRight />
          </Link>
        ) : (
          <p className="mt-6 rounded-2xl bg-bone-100 px-4 py-3 text-xs text-ink-400">
            <Link
              href="/register"
              className="font-medium text-maroon-800 underline-grow"
            >
              Create an account
            </Link>{" "}
            with this email to watch the status change from pending to
            approved on your dashboard.
          </p>
        )}

        <button
          type="button"
          onClick={() => {
            setStatus("idle");
            setOrg("");
            setNotes("");
            setSessionType("discovery");
            setErrorMsg(null);
            onReset();
          }}
          className="btn-ghost mt-4"
        >
          Book another session
        </button>
      </motion.div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      {/* Session type. All of them are free to request — the fee, if
          there is one, is scoped and invoiced separately. */}
      <fieldset>
        <legend className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-400">
          Session type
        </legend>
        <div className="mt-2 grid gap-2">
          {SESSION_OPTIONS.map((opt) => {
            const active = sessionType === opt.type;
            return (
              <button
                key={opt.type}
                type="button"
                onClick={() => setSessionType(opt.type)}
                aria-pressed={active}
                className={cn(
                  "flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition-colors",
                  active
                    ? "border-maroon-700 bg-maroon-50/60 ring-2 ring-maroon-700/15"
                    : "border-ink-900/10 bg-white hover:border-maroon-700/40",
                )}
              >
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-ink-900">
                    {opt.label}
                  </span>
                  <span className="block text-xs text-ink-400">{opt.blurb}</span>
                </span>
                {active ? (
                  <IconCheck className="h-4 w-4 shrink-0 text-maroon-800" />
                ) : null}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-ink-400">
          Requesting a slot costs nothing. If the work needs a fee, we&rsquo;ll
          scope it with you and send an invoice you can settle online or in
          person.
        </p>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" value={name} onChange={setName} required />
        <Field label="Email" type="email" value={email} onChange={setEmail} required />
        <Field
          label="Organization (optional)"
          value={org}
          onChange={setOrg}
          className="sm:col-span-2"
        />
        <Field
          label="What would you like to discuss?"
          placeholder="A short description helps us route this to the right person — current challenges, the team or program in scope, and any outcomes you're hoping for."
          multiline
          value={notes}
          onChange={setNotes}
        />
      </div>

      <AnimatePresence>
        {date && times.length > 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="rounded-2xl border border-maroon-700/15 bg-maroon-50/40 px-5 py-4 text-sm"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 text-ink-900">
                <IconCalendar className="mt-0.5 h-5 w-5 shrink-0 text-maroon-800" />
                <div>
                  <p className="font-medium">
                    {date.toLocaleDateString("en-US", {
                      weekday: "long",
                      month: "long",
                      day: "numeric",
                    })}
                  </p>
                  <ul className="mt-1.5 space-y-0.5 text-xs text-ink-400">
                    {times.map((t, i) => (
                      <li key={t}>
                        <span className="mr-1.5 inline-flex h-4 w-4 items-center justify-center rounded-full bg-gold-500/80 text-[0.6rem] font-bold text-cocoa-900">
                          {i + 1}
                        </span>
                        {to12h(t)} (PHT)
                        {i === 0 ? (
                          <span className="ml-1.5 text-maroon-800">· top choice</span>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <button
                type="button"
                onClick={onReset}
                className="text-xs font-medium uppercase tracking-[0.22em] text-maroon-800 underline-grow"
              >
                Change
              </button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <button
        type="submit"
        disabled={!ready || status === "loading"}
        className="btn-primary w-full justify-center"
      >
        {status === "loading" ? "Sending request…" : "Request this slot"}
        <IconArrowRight />
      </button>

      {status === "conflict" || status === "error" ? (
        <p
          role="alert"
          className={cn(
            "rounded-2xl px-4 py-3 text-xs",
            status === "conflict"
              ? "bg-gold-500/15 text-maroon-900"
              : "bg-maroon-50 text-maroon-800",
          )}
        >
          {errorMsg}
        </p>
      ) : null}

    </form>
  );
}

function to12h(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  const period = h >= 12 ? "PM" : "AM";
  const hr = ((h + 11) % 12) + 1;
  return `${hr}:${m.toString().padStart(2, "0")} ${period}`;
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  required,
  multiline,
  placeholder,
  className,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  required?: boolean;
  multiline?: boolean;
  placeholder?: string;
  className?: string;
}) {
  const id = React.useId();
  const Element = (multiline ? "textarea" : "input") as "input" | "textarea";

  return (
    <label
      htmlFor={id}
      className={cn("block", multiline && "sm:col-span-2", className)}
    >
      <span className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-400">
        {label}
        {required ? (
          <span aria-hidden className="ml-0.5 text-maroon-800">*</span>
        ) : null}
      </span>
      <Element
        id={id}
        type={multiline ? undefined : type}
        required={required}
        value={value}
        onChange={(e) => onChange((e.target as HTMLInputElement).value)}
        rows={multiline ? 4 : undefined}
        placeholder={placeholder}
        className="mt-1.5 w-full rounded-2xl border border-ink-900/10 bg-white px-4 py-3 text-sm text-ink-900 outline-none transition focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10"
      />
    </label>
  );
}
