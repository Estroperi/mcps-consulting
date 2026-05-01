"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { getBrowserSupabase, isSupabaseAvailable } from "@/lib/supabase/browser";
import { IconArrowRight, IconCheck } from "@/components/icons/Icon";

type Mode = "signin" | "signup";

interface AuthFormProps {
  mode: Mode;
  redirectTo?: string;
}

export function AuthForm({ mode, redirectTo = "/dashboard" }: AuthFormProps) {
  const router = useRouter();
  const supabase = getBrowserSupabase();
  const supabaseReady = isSupabaseAvailable();

  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [status, setStatus] = React.useState<"idle" | "loading" | "ok" | "err" | "magic-sent">("idle");
  const [error, setError] = React.useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("loading");
    setError(null);

    if (!supabase) {
      // Demo / no-Supabase mode — just show a friendly explanation.
      setStatus("err");
      setError(
        "Auth needs a Supabase project — see README. (You can still browse, book a call, and subscribe without signing in.)",
      );
      return;
    }

    try {
      if (mode === "signup") {
        const { error: err } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: name },
            emailRedirectTo: `${window.location.origin}/api/auth/callback?next=${encodeURIComponent(redirectTo)}`,
          },
        });
        if (err) throw err;
        setStatus("magic-sent");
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
    } catch (e: unknown) {
      setStatus("err");
      setError(e instanceof Error ? e.message : "Something went wrong.");
    }
  }

  async function handleMagicLink() {
    setStatus("loading");
    setError(null);
    if (!supabase) {
      setStatus("err");
      setError("Auth needs a Supabase project — see README.");
      return;
    }
    try {
      const { error: err } = await supabase.auth.signInWithOtp({
        email,
        options: {
          emailRedirectTo: `${window.location.origin}/api/auth/callback?next=${encodeURIComponent(redirectTo)}`,
        },
      });
      if (err) throw err;
      setStatus("magic-sent");
    } catch (e: unknown) {
      setStatus("err");
      setError(e instanceof Error ? e.message : "Could not send magic link.");
    }
  }

  if (status === "magic-sent") {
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
          We sent a magic link to <span className="font-medium text-ink-900">{email}</span>.
          Click it to {mode === "signup" ? "finish signing up" : "sign in"}.
        </p>
      </motion.div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {!supabaseReady ? (
        <div className="rounded-2xl border border-dashed border-maroon-700/30 bg-cream-100/60 p-4 text-xs text-ink-700">
          <strong className="text-maroon-800">Demo mode.</strong> Add Supabase keys to
          <code className="mx-1 rounded bg-white px-1 py-0.5">.env.local</code> to enable real accounts.
          Booking, subscribing, and contact already work — they persist to a local file in <code>.data/</code>.
        </div>
      ) : null}

      {mode === "signup" ? (
        <Field label="Full name" value={name} onChange={setName} required />
      ) : null}

      <Field label="Email" type="email" value={email} onChange={setEmail} required />
      <Field
        label="Password"
        type="password"
        value={password}
        onChange={setPassword}
        required
        minLength={8}
      />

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

      <div className="relative my-3 text-center text-xs uppercase tracking-[0.22em] text-ink-400">
        <span className="bg-white px-3">or</span>
        <span aria-hidden className="absolute inset-x-0 top-1/2 -z-10 h-px bg-ink-900/10" />
      </div>

      <button
        type="button"
        onClick={handleMagicLink}
        disabled={status === "loading" || !email}
        className="btn-ghost w-full justify-center"
      >
        Email me a magic link instead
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
      </span>
      <input
        id={id}
        type={type}
        value={value}
        required={required}
        minLength={minLength}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1.5 w-full rounded-2xl border border-ink-900/10 bg-white px-4 py-3 text-sm text-ink-900 outline-none transition focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10"
      />
    </label>
  );
}
