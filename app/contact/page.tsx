"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { PageHero } from "@/components/layout/PageHero";
import { Reveal } from "@/components/ui/Reveal";
import {
  IconMail,
  IconPhone,
  IconLocation,
  IconArrowRight,
  IconCheck,
  IconChat,
} from "@/components/icons/Icon";
import { site } from "@/lib/site";
import {
  ESCALATION_KEY,
  type StoredEscalation,
} from "@/components/clairea/ClaireaWidget";

const reasons = [
  { id: "consult", label: "Consulting engagement" },
  { id: "training", label: "Corporate training" },
  { id: "speaking", label: "Speaking inquiry" },
  { id: "media", label: "Media / press" },
  { id: "other", label: "Other" },
];

export default function ContactPage() {
  const [reason, setReason] = React.useState("consult");
  const [firstName, setFirstName] = React.useState("");
  const [lastName, setLastName] = React.useState("");
  const name = [firstName.trim(), lastName.trim()].filter(Boolean).join(" ");
  const [email, setEmail] = React.useState("");
  const [message, setMessage] = React.useState("");
  const [state, setState] = React.useState<"idle" | "loading" | "ok" | "err">("idle");
  // The chat Clairéa handed over, if we arrived from the widget.
  const [escalation, setEscalation] = React.useState<StoredEscalation | null>(
    null,
  );

  /** Signed in, the email is the account's and is not retyped. */
  const [emailLocked, setEmailLocked] = React.useState(false);

  // Signed in: the name and email come from the account, so there is less
  // to type. The names stay editable; the email is the account's own.
  React.useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (cancelled || !j?.user) return;
        const whole = String(j.user.name ?? "").trim();
        if (whole) {
          const cut = whole.lastIndexOf(" ");
          setFirstName((v) => v || (cut === -1 ? whole : whole.slice(0, cut)));
          setLastName((v) => v || (cut === -1 ? "" : whole.slice(cut + 1)));
        }
        if (j.user.email) {
          setEmail(j.user.email);
          setEmailLocked(true);
        }
      })
      .catch(() => {
        /* a guest types their own details */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  React.useEffect(() => {
    try {
      const raw = sessionStorage.getItem(ESCALATION_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as StoredEscalation;
      if (!parsed?.question) return;

      setEscalation(parsed);
      // Seed the message with what they already asked, so they can add to
      // it rather than retype it. Left editable — it's their inquiry.
      setMessage((m) => (m.trim() ? m : parsed.question));

      // Cleared immediately: a stale transcript attaching itself to an
      // unrelated inquiry an hour later would be worse than no context.
      sessionStorage.removeItem(ESCALATION_KEY);
    } catch {
      // Unreadable or unavailable storage — the form just opens empty.
    }
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setState("loading");
    try {
      await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reason,
          name,
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          email,
          message,
          ...(escalation ? { ai_context: escalation } : {}),
        }),
      });
      setState("ok");
    } catch {
      setState("err");
    }
  }

  return (
    <>
      <PageHero
        eyebrow="Contact"
        title={
          <>
            Tell us what you're <span className="italic font-light gradient-text">working on</span>.
          </>
        }
        description="The fastest path is the form below. We reply within one working day, on weekdays."
      />

      <section className="container-x pb-24">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <Reveal direction="left" className="lg:col-span-5">
            <div className="space-y-8 lg:pt-12">
              <ContactItem
                Icon={IconMail}
                heading="Email"
                value={site.email}
                href={`mailto:${site.email}`}
              />
              <ContactItem
                Icon={IconPhone}
                heading="Phone"
                value={site.phone}
                href={`tel:${site.phone.replace(/\s/g, "")}`}
              />
              <ContactItem
                Icon={IconLocation}
                heading="Studio"
                value={site.location}
              />
              <ContactItem
                Icon={IconChat}
                heading="Ask Clairéa"
                value="Try the chat widget at the bottom right — she can answer most questions instantly."
              />
            </div>
          </Reveal>

          <Reveal direction="right" className="lg:col-span-7">
            <div className="card p-8 md:p-10">
              <AnimatePresence mode="wait">
                {state === "ok" ? (
                  <motion.div
                    key="ok"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-center py-8"
                  >
                    <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-maroon-800 text-cream-50">
                      <IconCheck className="h-7 w-7" />
                    </div>
                    <h2 className="mt-5 font-display text-2xl text-ink-900">Got it.</h2>
                    <p className="mt-2 text-ink-400">
                      We'll reply within one working day. If it's urgent, please call.
                    </p>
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
                    {/* Shown rather than attached silently. The transcript
                        is going to a person either way; someone typing a
                        follow-up deserves to know what is already
                        travelling with it, and to be able to read it. */}
                    {escalation ? (
                      <details className="rounded-2xl border border-maroon-700/25 bg-maroon-50 p-4">
                        <summary className="cursor-pointer text-sm text-ink-900 marker:text-maroon-800">
                          <span className="font-semibold">
                            Your chat with Clairéa is attached.
                          </span>{" "}
                          <span className="text-ink-400">
                            The team will see it — tap to read what’s
                            included.
                          </span>
                        </summary>
                        <ul className="mt-3 space-y-2 border-t border-maroon-700/15 pt-3">
                          {escalation.transcript.map((t, i) => (
                            <li key={i} className="text-xs">
                              <span className="font-semibold uppercase tracking-[0.12em] text-maroon-800">
                                {t.role === "user" ? "You" : "Clairéa"}
                              </span>
                              <p className="mt-0.5 text-ink-900">{t.text}</p>
                            </li>
                          ))}
                        </ul>
                      </details>
                    ) : null}

                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-[0.18em] text-ink-400">
                        Reason for contact
                      </label>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {reasons.map((r) => (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => setReason(r.id)}
                            className={`rounded-full border px-4 py-1.5 text-sm transition ${
                              reason === r.id
                                ? "border-maroon-800 bg-maroon-800 text-cream-50"
                                : "border-ink-900/10 hover:border-maroon-700/40"
                            }`}
                          >
                            {r.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field label="First name" value={firstName} onChange={setFirstName} required />
                      <Field label="Last name" value={lastName} onChange={setLastName} required />
                    </div>

                    <Field
                      label="Email"
                      type="email"
                      value={email}
                      onChange={setEmail}
                      required
                      readOnly={emailLocked}
                      hint={emailLocked ? "From your account" : undefined}
                    />

                    <Field
                      label="What's on your mind?"
                      value={message}
                      onChange={setMessage}
                      multiline
                      required
                    />

                    <button
                      type="submit"
                      disabled={state === "loading"}
                      className="btn-primary w-full justify-center"
                    >
                      {state === "loading" ? "Sending…" : "Send message"}
                      <IconArrowRight />
                    </button>

                    {state === "err" ? (
                      <p className="text-xs text-maroon-800">
                        Something went wrong. Please email us directly at {site.email}.
                      </p>
                    ) : null}
                  </motion.form>
                )}
              </AnimatePresence>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}

function ContactItem({
  Icon,
  heading,
  value,
  href,
}: {
  Icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  heading: string;
  value: string;
  href?: string;
}) {
  const inner = (
    <div className="flex items-start gap-4">
      <div className="grid h-12 w-12 place-items-center rounded-2xl bg-maroon-50 text-maroon-800">
        <Icon className="h-5 w-5" />
      </div>
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-ink-400">
          {heading}
        </p>
        <p className="mt-1 text-ink-900">{value}</p>
      </div>
    </div>
  );

  return href ? (
    <a href={href} className="block underline-grow">
      {inner}
    </a>
  ) : (
    inner
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  required,
  multiline,
  readOnly,
  hint,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  required?: boolean;
  multiline?: boolean;
  readOnly?: boolean;
  hint?: string;
}) {
  const id = React.useId();
  const Element = (multiline ? "textarea" : "input") as "input" | "textarea";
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
      <Element
        id={id}
        type={multiline ? undefined : type}
        required={required}
        value={value}
        readOnly={readOnly}
        onChange={(e) => onChange((e.target as HTMLInputElement).value)}
        rows={multiline ? 5 : undefined}
        className={`mt-1.5 w-full rounded-2xl border border-ink-900/10 px-4 py-3 text-sm text-ink-900 outline-none transition focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10 ${
          readOnly ? "cursor-default bg-bone-100 text-ink-700" : "bg-white"
        }`}
      />
    </label>
  );
}
