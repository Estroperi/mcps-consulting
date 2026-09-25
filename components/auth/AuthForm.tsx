"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { getBrowserSupabase, isSupabaseAvailable } from "@/lib/supabase/browser";
import { IconArrowRight, IconCheck } from "@/components/icons/Icon";

type Mode = "signin" | "signup";

interface AuthFormProps {
  mode: Mode;
  redirectTo?: string;
  /** Pre-fill email/password from the test-account shortcut. */
  prefill?: { email: string; password: string };
}

/** "check-inbox" is sign-up under Supabase, which confirms the address
 *  by email before the account can be used. There is no passwordless
 *  sign-in any more: the client asked for the magic-link option to go
 *  from both screens, so email and password is the one way in. */
type Status = "idle" | "loading" | "ok" | "err" | "check-inbox";

export function AuthForm({ mode, redirectTo = "/dashboard", prefill }: AuthFormProps) {
  const router = useRouter();
  const supabase = getBrowserSupabase();
  const supabaseReady = isSupabaseAvailable();

  /* First and last name are asked for separately because that is how
     the account is modelled — tbl_user has user_fname and user_sname —
     and a single "Full name" box cannot be split back apart reliably
     ("Maria Clara Santos" has no one right answer). */
  const [firstName, setFirstName] = React.useState("");
  const [lastName, setLastName] = React.useState("");
  const name = [firstName.trim(), lastName.trim()].filter(Boolean).join(" ");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [status, setStatus] = React.useState<Status>("idle");
  const [error, setError] = React.useState<string | null>(null);

  // Pre-fill (used by the "Use this" buttons under test accounts)
  React.useEffect(() => {
    if (prefill) {
      setEmail(prefill.email);
      setPassword(prefill.password);
    }
  }, [prefill]);

  async function handleSupabase(): Promise<void> {
    if (!supabase) return;

    if (mode === "signup") {
      const { error: err } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { first_name: firstName.trim(), last_name: lastName.trim(), full_name: name },
          emailRedirectTo: `${window.location.origin}/api/auth/callback?next=${encodeURIComponent(redirectTo)}`,
        },
      });
      if (err) throw err;
      setStatus("check-inbox");
      return;
    }

    const { error: err } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (err) throw err;
    setStatus("ok");
    router.replace(redirectTo);
    router.refresh();
  }

  async function handleDemo(): Promise<void> {
    const url = mode === "signup" ? "/api/auth/register" : "/api/auth/login";
    const body =
      mode === "signup"
        ? { name, first_name: firstName.trim(), last_name: lastName.trim(), email, password }
        : { email, password };

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const j = await res.json().catch(() => ({}));

    if (!res.ok || !j.ok) {
      throw new Error(j?.error ?? "Sign in failed.");
    }

    setStatus("ok");
    router.replace(redirectTo);
    router.refresh();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("loading");
    setError(null);

    try {
      if (supabaseReady) {
        await handleSupabase();
      } else {
        await handleDemo();
      }
    } catch (e: unknown) {
      setStatus("err");
      setError(e instanceof Error ? e.message : "Something went wrong.");
    }
  }

  if (status === "check-inbox") {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        className="rounded-2xl border border-maroon-700/15 bg-maroon-50/40 p-6 text-center"
      >
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-maroon-800 text-cream-50">
          <IconCheck className="h-6 w-6" />
        </div>
        <p className="mt-4 font-medium text-ink-900">Check your inbox.</p>
        <p className="mt-1 text-sm text-ink-400">
          We sent a confirmation link to{" "}
          <span className="font-medium text-ink-900">{email}</span>. Click it to
          finish signing up.
        </p>
      </motion.div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {mode === "signup" ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="First name" value={firstName} onChange={setFirstName} required />
          <Field label="Last name" value={lastName} onChange={setLastName} required />
        </div>
      ) : null}

      <Field label="Email" type="email" value={email} onChange={setEmail} required />
      <Field
        label="Password"
        type="password"
        value={password}
        onChange={setPassword}
        required
        minLength={mode === "signup" ? 8 : undefined}
      />
      {mode === "signin" ? (
        // Every account can reset its own password — customers, the admin
        // and the accountant alike. Without it a forgotten password meant
        // asking a developer.
        <p className="-mt-2 text-right">
          <Link
            href={email ? `/forgot-password?email=${encodeURIComponent(email)}` : "/forgot-password"}
            className="text-xs font-medium text-maroon-800 underline-grow"
          >
            Forgot password?
          </Link>
        </p>
      ) : null}

      <button
        type="submit"
        disabled={status === "loading"}
        className="btn-primary w-full justify-center"
      >
        {status === "loading"
          ? mode === "signup"
            ? "Creating…"
            : "Signing in…"
          : mode === "signup"
          ? "Create account"
          : "Sign in"}
        <IconArrowRight />
      </button>

      <AnimatePresence>
        {error ? (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="rounded-2xl bg-maroon-50 px-4 py-3 text-xs text-maroon-800"
            role="alert"
          >
            {error}
          </motion.p>
        ) : null}
      </AnimatePresence>
    </form>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  required,
  minLength,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  required?: boolean;
  minLength?: number;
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
        minLength={minLength}
        autoComplete={
          type === "password"
            ? "current-password"
            : type === "email"
            ? "email"
            : undefined
        }
        onChange={(e) => onChange(e.target.value)}
        className="mt-1.5 w-full rounded-2xl border border-cocoa-700/15 bg-white px-4 py-3 text-sm text-ink-900 outline-none transition focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10"
      />
    </label>
  );
}
