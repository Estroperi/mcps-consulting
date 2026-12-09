"use client";

import * as React from "react";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import { authLinkOrigin } from "@/lib/site";
import { IconArrowRight, IconCheck } from "@/components/icons/Icon";

/**
 * Ask for a password-reset link.
 *
 * Supabase sends the email; its link comes back through
 * /api/auth/callback, which signs the person in for this one purpose and
 * lands them on /reset-password to choose a new password. The same flow
 * for every role — a customer, the admin, the accountant.
 *
 * The confirmation is worded the same whether or not the address has an
 * account, so this page can't be used to find out who does.
 */
export function ForgotPasswordForm({ initialEmail = "" }: { initialEmail?: string }) {
  const supabase = getBrowserSupabase();
  const [email, setEmail] = React.useState(initialEmail);
  const [state, setState] = React.useState<"idle" | "sending" | "sent" | "err">("idle");
  const [error, setError] = React.useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!/.+@.+\..+/.test(email)) {
      setState("err");
      setError("Enter the email you sign in with.");
      return;
    }
    if (!supabase) {
      setState("err");
      setError(
        "Reset emails are sent from the live site. On this local copy, sign in with a test account instead.",
      );
      return;
    }
    setState("sending");
    setError(null);
    const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${authLinkOrigin()}/api/auth/callback?next=${encodeURIComponent("/reset-password")}`,
    });
    // A rate limit is worth saying; anything about whether the account
    // exists is not.
    if (err && /rate|limit|too many/i.test(err.message)) {
      setState("err");
      setError("Too many reset emails were asked for just now. Wait a few minutes and try again.");
      return;
    }
    setState("sent");
  }

  if (state === "sent") {
    return (
      <div className="rounded-2xl border border-maroon-700/15 bg-maroon-50/40 p-6 text-center">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-maroon-800 text-cream-50">
          <IconCheck className="h-6 w-6" />
        </div>
        <p className="mt-4 font-medium text-ink-900">Check your inbox.</p>
        <p className="mt-1 text-sm text-ink-400">
          If <span className="font-medium text-ink-900">{email}</span> has an account, a
          link to set a new password is on its way. Open it on this device — it works once and
          expires after an hour.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <label className="block">
        <span className="text-xs font-semibold uppercase tracking-[0.1em] text-ink-400">
          Email<span aria-hidden className="ml-1 text-maroon-800">*</span>
        </span>
        <input
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (state === "err") setState("idle");
          }}
          className="mt-1.5 w-full rounded-2xl border border-cocoa-700/15 bg-white px-4 py-3 text-sm text-ink-900 outline-none transition focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10"
        />
      </label>
      <button type="submit" disabled={state === "sending"} className="btn-primary w-full justify-center">
        {state === "sending" ? "Sending…" : "Send reset link"}
        <IconArrowRight />
      </button>
      {error ? (
        <p role="alert" className="rounded-2xl bg-maroon-50 px-4 py-3 text-xs text-maroon-800">
          {error}
        </p>
      ) : null}
    </form>
  );
}
