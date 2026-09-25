"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { type Event } from "@/data/events";
import { IconArrowRight, IconCheck, IconSparkle } from "@/components/icons/Icon";
import { cn } from "@/lib/utils";

interface Props {
  event: Event;
}

type Status = "idle" | "loading" | "ok" | "already" | "full" | "err";

export function EventRegisterForm({ event }: Props) {
  const [firstName, setFirstName] = React.useState("");
  const [lastName, setLastName] = React.useState("");
  const name = [firstName.trim(), lastName.trim()].filter(Boolean).join(" ");
  const [email, setEmail] = React.useState("");
  const [org, setOrg] = React.useState("");
  const [status, setStatus] = React.useState<Status>("idle");
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [serverMsg, setServerMsg] = React.useState<string | null>(null);

  const ready = name.length > 1 && /.+@.+\..+/.test(email);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready) return;
    setStatus("loading");
    setErrorMsg(null);

    try {
      const res = await fetch("/api/events/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event_slug: event.slug,
          name,
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          email: email.trim().toLowerCase(),
          organization: org || undefined,
        }),
      });
      const j = await res.json().catch(() => ({}));

      if (res.ok && j.ok) {
        setServerMsg(j.message ?? null);
        setStatus(j.alreadyRegistered ? "already" : "ok");
        return;
      }
      if (res.status === 409) {
        setStatus("full");
        setErrorMsg(j?.error ?? "This event is fully booked.");
        return;
      }
      setStatus("err");
      setErrorMsg(j?.error ?? "Could not register.");
    } catch {
      setStatus("err");
      setErrorMsg("Network error. Try again.");
    }
  }

  if (status === "ok" || status === "already") {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        className="rounded-3xl border border-maroon-700/15 bg-bone-50 p-8 text-center shadow-warm-glow"
      >
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-maroon-800 text-cream-50">
          <IconCheck className="h-7 w-7" />
        </div>
        <h3 className="mt-5 font-display text-2xl text-ink-900">
          {status === "already" ? "Already in." : "You're registered."}
        </h3>
        <p className="mt-2 text-base text-ink-400">
          {serverMsg ??
            "We sent a confirmation to your email. We'll send the join link 24 hours before."}
        </p>
        <p className="mt-4 font-script text-2xl text-maroon-700/80 -rotate-2">
          see you there
        </p>
      </motion.div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="First name" value={firstName} onChange={setFirstName} required />
        <Field label="Last name" value={lastName} onChange={setLastName} required />
      </div>
      <Field
        label="Email (we'll send the join link here)"
        value={email}
        onChange={setEmail}
        type="email"
        required
      />
      <Field
        label="Organization (optional)"
        value={org}
        onChange={setOrg}
      />

      <button
        type="submit"
        disabled={!ready || status === "loading"}
        className="btn-primary w-full justify-center"
      >
        {status === "loading" ? (
          "Registering…"
        ) : (
          <>
            <IconSparkle className="h-4 w-4" />
            Reserve my seat — free
          </>
        )}
        <IconArrowRight />
      </button>

      <AnimatePresence>
        {(status === "err" || status === "full") && errorMsg ? (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            role="alert"
            className={cn(
              "rounded-2xl px-4 py-3 text-xs",
              status === "full"
                ? "bg-gold-500/15 text-cocoa-900"
                : "bg-maroon-50 text-maroon-800",
            )}
          >
            {errorMsg}
          </motion.p>
        ) : null}
      </AnimatePresence>

      <p className="text-xs text-ink-400">
        By registering you agree to receive event-related emails. Unsubscribe with one click anytime.
      </p>
    </form>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  required,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  required?: boolean;
}) {
  const id = React.useId();
  return (
    <label htmlFor={id} className="block">
      <span className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-400">
        {label}
        {required ? (
          <span aria-hidden className="ml-1 text-maroon-800">*</span>
        ) : null}
      </span>
      <input
        id={id}
        type={type}
        value={value}
        required={required}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1.5 w-full rounded-2xl border border-cocoa-700/15 bg-white px-4 py-3 text-sm text-ink-900 outline-none transition focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10"
      />
    </label>
  );
}
