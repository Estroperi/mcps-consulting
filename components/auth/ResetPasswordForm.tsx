"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import { IconArrowRight, IconCheck } from "@/components/icons/Icon";
import { passwordProblem } from "@/lib/accounts";
import { PasswordChecklist } from "@/components/auth/PasswordChecklist";

type Role = "admin" | "employee" | "client" | "accountant";

function homeFor(role: Role | undefined): string {
  if (role === "admin" || role === "employee") return "/admin";
  if (role === "accountant") return "/finance";
  return "/dashboard";
}

/**
 * Choose a new password, having arrived from the reset email.
 *
 * The link has already signed the person in (see /api/auth/callback), so
 * this is a plain password update on the current session. Without that
 * session — the link was used already, expired, or opened on another
 * device than the one that asked — there is nothing to update, and the
 * page says so and offers a fresh link rather than failing on submit.
 */
export function ResetPasswordForm() {
  const router = useRouter();
  const supabase = getBrowserSupabase();
  const [ready, setReady] = React.useState<boolean | null>(null);
  const [password, setPassword] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [state, setState] = React.useState<"idle" | "saving" | "done" | "err">("idle");
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!supabase) {
      setReady(false);
      return;
    }
    supabase.auth.getUser().then(({ data }) => setReady(Boolean(data.user)));
  }, [supabase]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    const problem = passwordProblem(password);
    if (problem) {
      setState("err");
      setError(problem);
      return;
    }
    if (password !== confirm) {
      setState("err");
      setError("The two passwords don't match.");
      return;
    }
    setState("saving");
    setError(null);
    const { error: err } = await supabase.auth.updateUser({ password });
    if (err) {
      setState("err");
      setError(
        /same|different/i.test(err.message)
          ? "Choose a password different from your old one."
          : "That didn't save. Ask for a new reset link and try again.",
      );
      return;
    }
    setState("done");
    // Straight to the account's own home — the admin to the console, the
    // accountant to finance, a customer to their dashboard.
    const me = await fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => r.json())
      .catch(() => null);
    window.setTimeout(() => {
      router.replace(homeFor(me?.user?.role as Role | undefined));
      router.refresh();
    }, 1200);
  }

  if (ready === null) {
    return <div aria-busy className="h-40 animate-pulse rounded-2xl bg-bone-100/70" />;
  }

  if (!ready) {
    return (
      <div className="rounded-2xl border border-maroon-700/15 bg-maroon-50/40 p-6 text-center">
        <p className="font-medium text-ink-900">This reset link can&rsquo;t be used.</p>
        <p className="mt-1 text-sm text-ink-400">
          It may have expired, been used already, or been opened on a different device from the
          one that asked for it.
        </p>
        <Link href="/forgot-password" className="btn-primary mt-5">
          Send a new link
          <IconArrowRight />
        </Link>
      </div>
    );
  }

  if (state === "done") {
    return (
      <div className="rounded-2xl border border-maroon-700/15 bg-maroon-50/40 p-6 text-center">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-maroon-800 text-cream-50">
          <IconCheck className="h-6 w-6" />
        </div>
        <p className="mt-4 font-medium text-ink-900">Password changed.</p>
        <p className="mt-1 text-sm text-ink-400">Taking you to your account…</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {[
        { label: "New password", value: password, set: setPassword, rules: true },
        { label: "Confirm new password", value: confirm, set: setConfirm, rules: false },
      ].map((f) => (
        <label key={f.label} className="block">
          <span className="text-xs font-semibold uppercase tracking-[0.1em] text-ink-400">
            {f.label}
            <span aria-hidden className="ml-1 text-maroon-800">*</span>
          </span>
          <input
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            aria-describedby={f.rules ? "pw-rules-reset" : undefined}
            value={f.value}
            onChange={(e) => {
              f.set(e.target.value);
              if (state === "err") setState("idle");
            }}
            className="mt-1.5 w-full rounded-2xl border border-cocoa-700/15 bg-white px-4 py-3 text-sm text-ink-900 outline-none transition focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10"
          />
        </label>
      ))}
      <PasswordChecklist id="pw-rules-reset" password={password} />
      <button type="submit" disabled={state === "saving"} className="btn-primary w-full justify-center">
        {state === "saving" ? "Saving…" : "Save new password"}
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
