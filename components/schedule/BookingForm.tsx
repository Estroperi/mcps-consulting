"use client";

import * as React from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { IconArrowRight, IconCalendar, IconClock, IconLock } from "@/components/icons/Icon";
import { cn } from "@/lib/utils";
import { cellYmd } from "@/lib/time/manila";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { BOOKING_TOPICS, MEETING_MINUTES, OTHER_TOPIC } from "@/lib/schedule/topics";

/** A rejected or expired request coming back to be booked again — see /api/schedule/rebook. */
export type RebookDetails = {
  id: string;
  first_name: string;
  last_name: string;
  org: string;
  topic: string | null;
  /** Every topic picked last time (one or more since 11 October 2026). */
  topics?: string[];
  notes: string;
  was: string;
  status: "rejected" | "expired";
  reason: string | null;
};

interface BookingFormProps {
  date: Date | null;
  /** Up to 3 time choices, in pick order. */
  times: string[];
  onReset: () => void;
  /** Called when the slot was already taken — frontend should refresh slots. */
  onConflict?: () => void;
  /** Called after a successful booking so the parent can refresh slots too. */
  onSuccess?: () => void;
  /** Details saved from a request that was rejected, to book it again. */
  rebook?: RebookDetails | null;
  /** The fewest times a request needs. */
  minTimes?: number;
}

type Status = "idle" | "loading" | "ok" | "conflict" | "error";

export function BookingForm({
  date,
  times,
  onReset,
  onConflict,
  onSuccess,
  rebook,
  minTimes = 1,
}: BookingFormProps) {
  const [firstName, setFirstName] = React.useState("");
  const [lastName, setLastName] = React.useState("");
  const name = [firstName.trim(), lastName.trim()].filter(Boolean).join(" ");
  const [email, setEmail] = React.useState("");
  const [org, setOrg] = React.useState("");
  const [notes, setNotes] = React.useState("");
  // One or more topics (client, 11 October 2026).
  const [topics, setTopics] = React.useState<string[]>([]);
  const isOther = topics.includes(OTHER_TOPIC);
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

  // A rejected request comes back filled in: only the date and times are
  // left to pick. The saved details win over the account's split of the
  // name, since they're what the customer typed last time.
  React.useEffect(() => {
    if (!rebook) return;
    if (rebook.first_name) setFirstName(rebook.first_name);
    if (rebook.last_name) setLastName(rebook.last_name);
    setOrg(rebook.org);
    const listed = (rebook.topics ?? (rebook.topic ? [rebook.topic] : [])).filter((t) =>
      (BOOKING_TOPICS as readonly string[]).includes(t),
    );
    // A request from before the topic list keeps its words under Others.
    setTopics(listed.length ? listed : rebook.notes ? [OTHER_TOPIC] : []);
    setNotes(rebook.notes);
  }, [rebook]);

  const ready =
    Boolean(date) &&
    times.length >= minTimes &&
    Boolean(name) &&
    /.+@.+\..+/.test(email) &&
    topics.length > 0 &&
    (!isOther || notes.trim().length > 0);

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
          topics,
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

  // "Are you sure?" before the request is sent (client, 25 November 2026).
  const [confirming, setConfirming] = React.useState(false);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready) return;
    setConfirming(true);
  }

  async function confirmBooking() {
    await submitBooking();
    setConfirming(false);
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
        {/* The site doesn't email booking decisions: they show in My
            Profile, Bookings, with the meeting link once approved. */}
        <p className="mt-2 text-ink-700">
          Once it&rsquo;s approved, the meeting link appears in My Profile under Bookings.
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
            setTopics([]);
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
    <form onSubmit={onSubmit} className="space-y-4">
      {/* There used to be a session-type picker here. The client asked
          for it to go: every request is the same conversation to start
          with, and what it turns into is scoped afterwards. What it is —
          half an hour, online — is said up front, not in the small print
          (client, 9 October 2026). */}
      <MeetingFormat />

      {rebook ? <RebookNote rebook={rebook} /> : null}

      <div className="grid gap-3 sm:grid-cols-2">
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
        />
        <Field
          label="Organization"
          placeholder="Optional"
          value={org}
          onChange={setOrg}
        />
      </div>

      <TopicPicker value={topics} onChange={setTopics} />

      <Field
        label={isOther ? "Tell us what you'd like to discuss" : "Anything else we should know? (optional)"}
        placeholder={
          isOther
            ? "Tell us what you'd like to talk about."
            : "Type anything you'd like Coach Tina to know before the meeting."
        }
        multiline
        required={isOther}
        value={notes}
        onChange={setNotes}
      />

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
                        {to12h(t)} (PHT) · {MEETING_MINUTES} min online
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
          ? "Sending request…"
          : date && times.length > 0 && times.length < minTimes
            ? `Pick ${minTimes - times.length} more time${minTimes - times.length === 1 ? "" : "s"}`
            : "Submit booking"}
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

      <ConfirmDialog
        open={confirming}
        title="Submit this booking?"
        confirmLabel="Yes, submit booking"
        busy={status === "loading"}
        busyLabel="Submitting…"
        onConfirm={() => void confirmBooking()}
        onCancel={() => setConfirming(false)}
      >
        {date ? (
          <>
            <p className="font-medium text-ink-900">
              {date.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
            </p>
            <p>
              {times.map((t) => to12h(t)).join(", ")} (PHT) · {MEETING_MINUTES}-minute online meeting
            </p>
            {topics.length ? <p className="mt-2">Topics: {topics.join(", ")}</p> : null}
          </>
        ) : null}
      </ConfirmDialog>
    </form>
  );
}

/** What every booking is, said before anything is asked. */
function MeetingFormat() {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-maroon-700/20 bg-maroon-50/60 px-3.5 py-2.5">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-maroon-800 text-cream-50">
        <span className="text-center leading-none">
          <span className="block font-display text-lg">{MEETING_MINUTES}</span>
          <span className="block text-[0.55rem] uppercase tracking-[0.14em]">min</span>
        </span>
      </span>
      <div className="min-w-0">
        <p className="font-display text-base leading-tight text-ink-900">
          A {MEETING_MINUTES}-minute online meeting with Coach Tina
        </p>
      </div>
    </div>
  );
}

/** Shown when the form came back filled in from a rejected request. */
function RebookNote({ rebook }: { rebook: RebookDetails }) {
  const was = new Date(rebook.was).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "Asia/Manila",
  });
  return (
    <div className="rounded-2xl border border-gold-500/40 bg-gold-500/[0.08] px-4 py-3 text-xs text-cocoa-900">
      <p className="text-xs font-semibold">
        Booking again — your details from the {was} request are filled in.
      </p>
      {rebook.reason ? (
        <p className="mt-1 text-xs text-ink-700">
          <span className="text-ink-400">Why it was declined · </span>
          {rebook.reason}
        </p>
      ) : rebook.status === "expired" ? (
        <p className="mt-1 text-xs text-ink-700">That request&rsquo;s date passed before it was answered.</p>
      ) : null}
      <p className="mt-1 text-xs text-ink-400">
        Pick a new date and three times. Your topics and notes are kept.
      </p>
    </div>
  );
}

/** The usual reasons people book Coach Tina, and Others for the rest — one or more. */
function TopicPicker({
  value,
  onChange,
}: {
  value: string[];
  onChange: (v: string[]) => void;
}) {
  return (
    <fieldset>
      <legend className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-400">
        What would you like to discuss with Coach Tina?
        <span aria-hidden className="ml-0.5 text-maroon-800">*</span>
        <span className="ml-1.5 normal-case tracking-normal text-ink-400/80">Pick one or more</span>
      </legend>
      <div role="group" className="mt-2 flex flex-wrap gap-1.5">
        {BOOKING_TOPICS.map((t) => {
          const on = value.includes(t);
          return (
            <button
              key={t}
              type="button"
              role="checkbox"
              aria-checked={on}
              onClick={() => onChange(on ? value.filter((x) => x !== t) : [...value, t])}
              className={cn(
                "rounded-full border px-2.5 py-1 text-[0.7rem] font-medium transition",
                on
                  ? "border-maroon-800 bg-maroon-800 text-cream-50"
                  : "border-cocoa-700/15 bg-white text-cocoa-700 hover:border-maroon-700/40 hover:text-maroon-800",
                t === OTHER_TOPIC && !on && "border-dashed",
              )}
            >
              {t}
            </button>
          );
        })}
      </div>
    </fieldset>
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
      className={cn("block", className)}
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
        rows={multiline ? 3 : undefined}
        placeholder={placeholder}
        readOnly={readOnly}
        className={cn(
          "mt-1 w-full rounded-2xl border border-ink-900/10 px-4 py-2.5 text-sm text-ink-900 outline-none transition focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10",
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
  // Back to this page as it was — a "Book again" link keeps its ?rebook=.
  const next = encodeURIComponent(
    typeof window === "undefined" ? "/schedule" : window.location.pathname + window.location.search,
  );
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
        can track it on My profile.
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
