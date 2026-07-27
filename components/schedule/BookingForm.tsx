"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { IconArrowRight, IconCheck, IconCalendar, IconClock } from "@/components/icons/Icon";
import { cn } from "@/lib/utils";
import { SESSION_OPTIONS, type SessionType } from "@/lib/pricing";
import {
  PaymentModal,
  type PaymentSubmission,
} from "@/components/learning/PaymentModal";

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
  const [payOpen, setPayOpen] = React.useState(false);
  const [paid, setPaid] = React.useState(false);

  const session =
    SESSION_OPTIONS.find((s) => s.type === sessionType) ?? SESSION_OPTIONS[0]!;

  const ready =
    Boolean(date) && times.length > 0 && Boolean(name) && /.+@.+\..+/.test(email);

  async function submitBooking(payment?: PaymentSubmission) {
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
          payment,
        }),
      });
      const j = await res.json().catch(() => ({}));

      if (res.ok && j.ok) {
        // Payments clear on submission, so a returned status means paid.
        setPaid(j.paymentStatus === "verified");
        setPayOpen(false);
        setStatus("ok");
        onSuccess?.();
        return;
      }

      if (res.status === 409) {
        setPayOpen(false);
        setStatus("conflict");
        setErrorMsg(j?.error ?? "That slot was just taken.");
        onConflict?.();
        return;
      }

      setStatus("error");
      setErrorMsg(j?.error ?? "Something went wrong. Please try again.");
      // Bubble up so the payment sheet shows the error inline too.
      if (payment) throw new Error(j?.error ?? "failed");
    } catch (err) {
      if (payment) throw err;
      setStatus("error");
      setErrorMsg("Network error. Please try again.");
    }
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready) return;
    // Paid sessions route through the GCash/Maya sheet first.
    if (session.price > 0) {
      setPayOpen(true);
      return;
    }
    void submitBooking();
  }

  if (status === "ok") {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        className="rounded-3xl border border-maroon-700/15 bg-cream-50 p-8 text-center"
      >
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-maroon-800 text-cream-50">
          <IconCheck className="h-7 w-7" />
        </div>
        <h3 className="mt-5 font-display text-2xl text-ink-900">You're booked.</h3>
        <p className="mt-2 text-ink-400">
          A confirmation is on its way to{" "}
          <span className="font-medium text-ink-900">{email}</span>. We'll lock in
          the time that works best and send the meeting link 24 hours ahead.
        </p>
        {paid ? (
          <p className="mx-auto mt-4 inline-flex items-center gap-2 rounded-full bg-maroon-50 px-4 py-2 text-xs font-medium text-maroon-800">
            <IconCheck className="h-4 w-4" />
            Payment confirmed — your receipt is on the way.
          </p>
        ) : null}
        <button
          type="button"
          onClick={() => {
            setStatus("idle");
            setName("");
            setEmail("");
            setOrg("");
            setNotes("");
            setSessionType("discovery");
            setPaid(false);
            setErrorMsg(null);
            onReset();
          }}
          className="btn-ghost mt-6"
        >
          Book another session
        </button>
      </motion.div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      {/* Session type — free discovery call, or a paid session that
          routes through the GCash/Maya checkout sheet. */}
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
                <span
                  className={cn(
                    "shrink-0 rounded-full px-3 py-1 text-xs font-semibold",
                    opt.price > 0
                      ? "bg-gold-500/15 text-cocoa-900"
                      : "bg-maroon-50 text-maroon-800",
                  )}
                  data-tnum
                >
                  {opt.price > 0 ? `₱${opt.price.toLocaleString()}` : "Free"}
                </span>
              </button>
            );
          })}
        </div>
        {session.price > 0 ? (
          <p className="mt-2 text-xs text-ink-400">
            Paid via GCash or Maya at the next step. Your slot is confirmed as
            soon as the payment goes through.
          </p>
        ) : null}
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
        {status === "loading"
          ? "Booking…"
          : session.price > 0
            ? `Continue to payment · ₱${session.price.toLocaleString()}`
            : "Confirm booking"}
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

      <PaymentModal
        open={payOpen}
        amount={session.price}
        itemLabel={`${session.label}${
          date
            ? ` — ${date.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`
            : ""
        }${times[0] ? `, ${to12h(times[0])}` : ""}`}
        onClose={() => setPayOpen(false)}
        onSubmit={(payment) => submitBooking(payment)}
      />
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
