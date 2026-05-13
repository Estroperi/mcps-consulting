"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { IconArrowRight, IconCheck, IconCalendar } from "@/components/icons/Icon";
import { cn } from "@/lib/utils";

interface BookingFormProps {
  date: Date | null;
  time: string | null;
  onReset: () => void;
  /** Called when the slot was already taken — frontend should refresh slots. */
  onConflict?: () => void;
  /** Called after a successful booking so the parent can refresh slots too. */
  onSuccess?: () => void;
}

type Status = "idle" | "loading" | "ok" | "conflict" | "error";

type BookingType = "discovery" | "coaching" | "consult";

const bookingOptions: Array<{ id: BookingType; label: string; sub: string }> = [
  {
    id: "discovery",
    label: "Discovery call",
    sub: "A first conversation to understand your context and what you're solving for.",
  },
  {
    id: "coaching",
    label: "Coaching session",
    sub: "1:1 leadership coaching with Coach Tina (existing clients).",
  },
  {
    id: "consult",
    label: "Consulting scoping",
    sub: "Scope a culture, change, or leadership-development engagement.",
  },
];

export function BookingForm({
  date,
  time,
  onReset,
  onConflict,
  onSuccess,
}: BookingFormProps) {
  const [type, setType] = React.useState<BookingType>("discovery");
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [org, setOrg] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [status, setStatus] = React.useState<Status>("idle");
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const ready = Boolean(date && time && name && /.+@.+\..+/.test(email));

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || !date || !time) return;
    setStatus("loading");
    setErrorMsg(null);
    try {
      const res = await fetch("/api/schedule/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: date.toISOString(),
          time,
          type,
          name,
          email,
          org: org || undefined,
          notes: notes || undefined,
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
          <span className="font-medium text-ink-900">{email}</span>. We'll send the
          meeting link 24 hours ahead.
        </p>
        <button
          type="button"
          onClick={() => {
            setStatus("idle");
            setName("");
            setEmail("");
            setOrg("");
            setNotes("");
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
      <div>
        <span className="block text-xs font-semibold uppercase tracking-[0.18em] text-ink-400">
          Type of conversation
        </span>
        <div className="mt-3 grid gap-2">
          {bookingOptions.map((opt) => (
            <label
              key={opt.id}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-2xl border px-4 py-3 transition",
                type === opt.id
                  ? "border-maroon-800 bg-maroon-50/60"
                  : "border-ink-900/10 hover:border-maroon-700/40",
              )}
            >
              <input
                type="radio"
                name="booking-type"
                value={opt.id}
                checked={type === opt.id}
                onChange={() => setType(opt.id)}
                className="mt-1 h-4 w-4 accent-maroon-800"
              />
              <span className="min-w-0">
                <span className="block font-medium text-ink-900">{opt.label}</span>
                <span className="block text-xs text-ink-400">{opt.sub}</span>
              </span>
            </label>
          ))}
        </div>
      </div>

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
        {date && time ? (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex items-center justify-between rounded-2xl border border-maroon-700/15 bg-maroon-50/40 px-5 py-4 text-sm"
          >
            <div className="flex items-center gap-3 text-ink-900">
              <IconCalendar className="h-5 w-5 text-maroon-800" />
              <div>
                <p className="font-medium">
                  {date.toLocaleDateString("en-US", {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                  })}
                </p>
                <p className="text-xs text-ink-400">at {time} (PHT)</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onReset}
              className="text-xs font-medium uppercase tracking-[0.22em] text-maroon-800 underline-grow"
            >
              Change
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <button
        type="submit"
        disabled={!ready || status === "loading"}
        className="btn-primary w-full justify-center"
      >
        {status === "loading" ? "Booking…" : "Confirm booking"}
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
