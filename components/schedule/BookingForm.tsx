"use client";

import * as React from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { IconArrowRight, IconCalendar, IconClock, IconLock } from "@/components/icons/Icon";
import { cn } from "@/lib/utils";
import { cellYmd } from "@/lib/time/manila";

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
  const [firstName, setFirstName] = React.useState("");
  const [lastName, setLastName] = React.useState("");
  const name = [firstName.trim(), lastName.trim()].filter(Boolean).join(" ");
  const [email, setEmail] = React.useState("");
  const [org, setOrg] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [status, setStatus] = React.useState<Status>("idle");
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  /** null until the session check answers, so a signed-in customer never
   *  sees the log-in prompt flash up first. */
  const [signedIn, setSignedIn] = React.useState<boolean | null>(null);

  // Booking needs an account: the calendar is public, the request is not.
  // The account also supplies the email, so the confirmation and the
  // dashboard entry can't end up under a mistyped address.
  React.useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (cancelled) return;
        if (!j?.user) {
          setSignedIn(false);
          return;
        }
        setSignedIn(true);
        /* The account holds one name; the form asks for two. Everything
           before the last space is the first name, which is the only
           split that is safe to undo by typing. */
        const whole = (j.user.name ?? "").trim();
        if (whole) {
          const cut = whole.lastIndexOf(" ");
          setFirstName((v) => v || (cut === -1 ? whole : whole.slice(0, cut)));
          setLastName((v) => v || (cut === -1 ? "" : whole.slice(cut + 1)));
        }
        setEmail(j.user.email ?? "");
      })
      .catch(() => {
        if (!cancelled) setSignedIn(false);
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

    // The first pick is the slot the request holds. All of them are sent,
    // in order, so the admin can confirm whichever one works — they show
    // up in the console as buttons, not as a line buried in the notes.
    const [primary] = times;

    try {
      const res = await fetch("/api/schedule/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          // The day as the calendar shows it. A timestamp of the device's
          // midnight left the server to guess which day that was.
          date: cellYmd(date),
          time: primary,
          times,
          name,
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          email,
          org: org || undefined,
          notes: notes.trim() || undefined,
        }),
      });
      const j = await res.json().catch(() => ({}));

      if (res.ok && j.ok) {
        setStatus("ok");
        onSuccess?.();
        return;
      }

      if (res.status === 401) {
        setSignedIn(false);
        setStatus("idle");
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
        <Link href="/dashboard/appointments" className="btn-primary mt-6">
          Track this appointment
          <IconArrowRight />
        </Link>

        <button
          type="button"
          onClick={() => {
            setStatus("idle");
            setOrg("");
            setNotes("");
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

  if (signedIn === null) {
    return (
      <div aria-busy className="h-48 animate-pulse rounded-2xl bg-bone-100/70" />
    );
  }

  if (!signedIn) {
    return <LoginToBook date={date} times={times} />;
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      {/* There used to be a session-type picker here. The client asked
          for it to go: every request is the same conversation to start
          with, and what it turns into is scoped afterwards. */}
      <p className="text-xs text-ink-400">
        Requesting a slot costs nothing. If the work needs a fee, we&rsquo;ll
        scope it with you and send an invoice you can settle online or in
        person.
      </p>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="First name" value={firstName} onChange={setFirstName} required />
        <Field label="Last name" value={lastName} onChange={setLastName} required />
        <Field
          label="Email"
          type="email"
          value={email}
          onChange={setEmail}
          required
          readOnly
          hint="From your account"
          className="sm:col-span-2"
        />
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
  readOnly,
  hint,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  required?: boolean;
  multiline?: boolean;
  placeholder?: string;
  className?: string;
  readOnly?: boolean;
  hint?: string;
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
        {hint ? (
          <span className="ml-2 font-normal normal-case tracking-normal text-ink-400/80">
            · {hint}
          </span>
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
        readOnly={readOnly}
        className={cn(
          "mt-1.5 w-full rounded-2xl border border-ink-900/10 px-4 py-3 text-sm text-ink-900 outline-none transition focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10",
          readOnly ? "cursor-default bg-bone-100 text-ink-700" : "bg-white",
        )}
      />
    </label>
  );
}

/**
 * What a guest sees in place of the form. The calendar beside it stays
 * fully usable — anyone can see which days and times are still open —
 * so the prompt keeps whatever they picked in view and sends them back
 * here after signing in.
 */
function LoginToBook({ date, times }: { date: Date | null; times: string[] }) {
  const next = encodeURIComponent("/schedule");
  return (
    <div className="rounded-2xl border border-maroon-700/15 bg-maroon-50/40 p-6 text-center">
      <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-maroon-800 text-cream-50">
        <IconLock className="h-5 w-5" />
      </div>
      <p className="mt-4 font-display text-xl text-ink-900">
        Please log in to book an appointment.
      </p>
      <p className="mx-auto mt-2 max-w-sm text-sm text-ink-400">
        You can browse the calendar freely — faded days and times are already
        taken. To request a slot, sign in so we can confirm it to you and you
        can track it on your dashboard.
      </p>
      {date && times.length > 0 ? (
        <p className="mt-3 text-xs text-maroon-800">
          You picked{" "}
          {date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}{" "}
          · {times.map(to12h).join(", ")}. Pick them again once you&rsquo;re signed in.
        </p>
      ) : null}
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <Link href={`/login?next=${next}`} className="btn-primary">
          Log in
          <IconArrowRight />
        </Link>
        <Link href={`/register?next=${next}`} className="btn-ghost">
          Create an account
        </Link>
      </div>
    </div>
  );
}
