"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { IconArrowRight, IconCheck, IconClose } from "@/components/icons/Icon";

type Reason = "consult" | "training" | "speaking";

/**
 * The form that pops up when a service is clicked on Services Offered
 * (client, 17 November 2026). It is sent as an inquiry, tagged with the
 * service, so it lands in the Consultant's Inquiries with everything else.
 * A logged-in customer finds their name and email filled in.
 */
export function ServiceInquiry({
  service,
  reason,
  children,
  className,
}: {
  service: string;
  reason: Reason;
  /** What is clicked to open it (the card, or "Talk to us about this"). */
  children: React.ReactNode;
  className?: string;
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      {/* A clickable block rather than a <button>: the card holds a
          heading and a list, which a button may not contain. */}
      <div
        role="button"
        tabIndex={0}
        aria-haspopup="dialog"
        aria-label={`Ask about ${service}`}
        onClick={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className={(className ?? "") + " cursor-pointer"}
      >
        {children}
      </div>
      <ServiceInquiryDialog open={open} onClose={() => setOpen(false)} service={service} reason={reason} />
    </>
  );
}

function ServiceInquiryDialog({
  open,
  onClose,
  service,
  reason,
}: {
  open: boolean;
  onClose: () => void;
  service: string;
  reason: Reason;
}) {
  const [mounted, setMounted] = React.useState(false);
  const [firstName, setFirstName] = React.useState("");
  const [lastName, setLastName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [company, setCompany] = React.useState("");
  const [message, setMessage] = React.useState("");
  const [state, setState] = React.useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = React.useState<string | null>(null);
  const [locked, setLocked] = React.useState(false);
  const first = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => setMounted(true), []);

  // Prefill from the account, once per opening.
  React.useEffect(() => {
    if (!open) return;
    setState("idle");
    setError(null);
    let cancelled = false;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (cancelled || !j?.user) return;
        const whole = String(j.user.name ?? "").trim();
        const cut = whole.lastIndexOf(" ");
        setFirstName((v) => v || (cut === -1 ? whole : whole.slice(0, cut)));
        setLastName((v) => v || (cut === -1 ? "" : whole.slice(cut + 1)));
        setEmail(j.user.email ?? "");
        setLocked(Boolean(j.user.email));
      })
      .catch(() => {});
    const t = window.setTimeout(() => first.current?.focus(), 50);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    setError(null);
    const name = [firstName.trim(), lastName.trim()].filter(Boolean).join(" ");
    const lines = [
      `Service: ${service}`,
      company.trim() ? `Company: ${company.trim()}` : null,
      "",
      message.trim() || `I'd like to know more about ${service}.`,
    ].filter((l) => l !== null);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason, name, email: email.trim(), message: lines.join("\n") }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.ok) {
        setState("error");
        setError("Couldn't send that. Check your details and try again.");
        return;
      }
      setState("sent");
    } catch {
      setState("error");
      setError("Network error. Check your connection and try again.");
    }
  }

  if (!mounted) return null;
  const field =
    "mt-1 w-full rounded-2xl border border-cocoa-700/15 bg-white px-4 py-2.5 text-sm text-ink-900 outline-none transition focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10";
  const label = "text-xs font-semibold uppercase tracking-[0.08em] text-ink-400";

  return createPortal(
    <AnimatePresence>
      {open ? (
        <motion.div
          key="svc"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[90] grid place-items-center overflow-y-auto bg-ink-900/50 p-4 backdrop-blur-sm"
          onMouseDown={() => (state === "sending" ? null : onClose())}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="svc-title"
            onMouseDown={(e) => e.stopPropagation()}
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8 }}
            className="card w-full max-w-lg p-6 sm:p-7 max-h-[calc(100dvh-2rem)] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[0.72rem] font-semibold uppercase tracking-[0.1em] text-maroon-800">Services Offered</p>
                <h2 id="svc-title" className="mt-1 font-display text-2xl text-ink-900">
                  {service}
                </h2>
              </div>
              <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 -mt-1 rounded-full p-2 text-ink-400 hover:bg-bone-100">
                <IconClose className="h-4 w-4" />
              </button>
            </div>

            {state === "sent" ? (
              <div className="mt-5 text-center">
                <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-maroon-800 text-cream-50">
                  <IconCheck className="h-6 w-6" />
                </div>
                <p className="mt-3 font-display text-xl text-ink-900">Thank you.</p>
                <p className="mt-1 text-sm text-ink-400">
                  Coach Tina&rsquo;s team will reply to {email} within one working day.
                </p>
                <button type="button" onClick={onClose} className="btn-ghost mt-5 px-5 py-2 text-sm">
                  Close
                </button>
              </div>
            ) : (
              <form onSubmit={submit} className="mt-5 grid gap-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className={label}>First name *</span>
                    <input ref={first} required value={firstName} onChange={(e) => setFirstName(e.target.value)} autoComplete="given-name" className={field} />
                  </label>
                  <label className="block">
                    <span className={label}>Last name *</span>
                    <input required value={lastName} onChange={(e) => setLastName(e.target.value)} autoComplete="family-name" className={field} />
                  </label>
                </div>
                <label className="block">
                  <span className={label}>Email *</span>
                  <input
                    type="email"
                    required
                    value={email}
                    readOnly={locked}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    className={field + (locked ? " cursor-default bg-bone-100" : "")}
                  />
                </label>
                <label className="block">
                  <span className={label}>Company</span>
                  <input value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Optional" autoComplete="organization" className={field} />
                </label>
                <label className="block">
                  <span className={label}>What would you like to work on?</span>
                  <textarea
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    rows={3}
                    placeholder="Optional: your team, goals, timing"
                    className={field + " resize-y"}
                  />
                </label>
                {error ? (
                  <p role="alert" className="text-xs font-medium text-maroon-800">
                    {error}
                  </p>
                ) : null}
                <button type="submit" disabled={state === "sending"} className="btn-primary mt-1 justify-center disabled:opacity-50">
                  {state === "sending" ? "Sending…" : "Send"}
                  <IconArrowRight />
                </button>
              </form>
            )}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
