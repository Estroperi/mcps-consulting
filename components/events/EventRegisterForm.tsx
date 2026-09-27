"use client";

import * as React from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { type Event } from "@/data/events";
import { IconArrowRight, IconCheck, IconSparkle, IconLock } from "@/components/icons/Icon";
import { cn } from "@/lib/utils";

interface Props {
  event: Event;
}

type Status = "idle" | "loading" | "ok" | "already" | "full" | "err";

/**
 * Registering for an event needs an account, the same as booking an
 * appointment and commenting on a post. A guest sees why and the way in;
 * a signed-in customer finds their name already filled in and their
 * email fixed to the account, which is where the join link goes. Someone
 * who already holds a seat is told so instead of being shown the form.
 */
export function EventRegisterForm({ event }: Props) {
  const [firstName, setFirstName] = React.useState("");
  const [lastName, setLastName] = React.useState("");
  const name = [firstName.trim(), lastName.trim()].filter(Boolean).join(" ");
  const [email, setEmail] = React.useState("");
  const [org, setOrg] = React.useState("");
  const [status, setStatus] = React.useState<Status>("idle");
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [serverMsg, setServerMsg] = React.useState<string | null>(null);
  /** null until the session check answers, so nobody sees the wrong box flash first. */
  const [signedIn, setSignedIn] = React.useState<boolean | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    fetch(`/api/events/register?event_slug=${encodeURIComponent(event.slug)}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (cancelled) return;
        if (!j?.signedIn) {
          setSignedIn(false);
          return;
        }
        setSignedIn(true);
        /* The account holds one name; the form asks for two. Everything
           before the last space is the first name — the only split that
           is safe to undo by typing. */
        const whole = String(j.user?.name ?? "").trim();
        if (whole) {
          const cut = whole.lastIndexOf(" ");
          setFirstName((v) => v || (cut === -1 ? whole : whole.slice(0, cut)));
          setLastName((v) => v || (cut === -1 ? "" : whole.slice(cut + 1)));
        }
        setEmail(j.user?.email ?? "");
        if (j.registered) {
          setServerMsg("You're already registered for this event.");
          setStatus("already");
        }
      })
      .catch(() => {
        if (!cancelled) setSignedIn(false);
      });
    return () => {
      cancelled = true;
    };
  }, [event.slug]);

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
          organization: org || undefined,
        }),
      });
      const j = await res.json().catch(() => ({}));

      if (res.ok && j.ok) {
        setServerMsg(j.message ?? null);
        setStatus(j.alreadyRegistered ? "already" : "ok");
        return;
      }
      if (res.status === 401) {
        setSignedIn(false);
        setStatus("idle");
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
          {status === "already" ? "Already registered." : "You're registered."}
        </h3>
        <p className="mt-2 text-base text-ink-400">
          {status === "already"
            ? `${serverMsg ?? "You're already registered for this event."} We'll send the join link to ${email || "your email"} 24 hours before.`
            : (serverMsg ??
              "We sent a confirmation to your email. We'll send the join link 24 hours before.")}
        </p>
        <p className="mt-4 font-script text-2xl text-maroon-700/80 -rotate-2">
          see you there
        </p>
      </motion.div>
    );
  }

  if (signedIn === null) {
    return <div aria-busy className="h-48 animate-pulse rounded-2xl bg-bone-100/70" />;
  }

  if (!signedIn) {
    return <LoginToRegister slug={event.slug} />;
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
        readOnly
        hint="From your account"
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

/** What a guest sees in place of the form, with the way back to this event. */
function LoginToRegister({ slug }: { slug: string }) {
  const next = encodeURIComponent(`/events/${slug}`);
  return (
    <div className="rounded-2xl border border-maroon-700/15 bg-maroon-50/40 p-6 text-center">
      <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-maroon-800 text-cream-50">
        <IconLock className="h-5 w-5" />
      </div>
      <p className="mt-4 font-display text-xl text-ink-900">Sign in to register.</p>
      <p className="mx-auto mt-2 max-w-sm text-sm text-ink-400">
        Only signed-in members can reserve a seat — the join link is sent to
        your account&rsquo;s email, and the event shows up on your dashboard.
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <Link href={`/login?next=${next}`} className="btn-primary">
          Log in
          <IconArrowRight />
        </Link>
        <Link href={`/register?next=${next}`} className="btn-ghost">
          Sign up
        </Link>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  required,
  readOnly,
  hint,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  required?: boolean;
  readOnly?: boolean;
  hint?: string;
}) {
  const id = React.useId();
  return (
    <label htmlFor={id} className="block">
      <span className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-400">
        {label}
        {required ? (
          <span aria-hidden className="ml-1 text-maroon-800">*</span>
        ) : null}
        {hint ? (
          <span className="ml-2 font-normal normal-case tracking-normal text-ink-400/80">
            · {hint}
          </span>
        ) : null}
      </span>
      <input
        id={id}
        type={type}
        value={value}
        required={required}
        readOnly={readOnly}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          "mt-1.5 w-full rounded-2xl border border-cocoa-700/15 px-4 py-3 text-sm text-ink-900 outline-none transition focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10",
          readOnly ? "cursor-default bg-bone-100 text-ink-700" : "bg-white",
        )}
      />
    </label>
  );
}
