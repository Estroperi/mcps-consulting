"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { getBrowserSupabase, isSupabaseAvailable } from "@/lib/supabase/browser";
import { IconArrowRight, IconCheck } from "@/components/icons/Icon";
import { COUNTRIES, DEFAULT_COUNTRY } from "@/lib/countries";
import { PASSWORD_MIN, friendlyAuthError, passwordProblem } from "@/lib/accounts";
import { PasswordChecklist } from "@/components/auth/PasswordChecklist";
import { authLinkOrigin } from "@/lib/site";
import { forgetTermsAcceptance, markTermsDue } from "@/lib/terms";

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
  /* Asked at registration since the client's list of 7 October 2026:
     country or region, the company (optional), and the password twice. */
  const [country, setCountry] = React.useState(DEFAULT_COUNTRY);
  const [company, setCompany] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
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
          data: {
            first_name: firstName.trim(),
            last_name: lastName.trim(),
            full_name: name,
            country,
            organization: company.trim(),
          },
          emailRedirectTo: `${authLinkOrigin()}/api/auth/callback?next=${encodeURIComponent(redirectTo)}`,
        },
      });
      if (err) throw new Error(friendlyAuthError(err.message));
      setStatus("check-inbox");
      return;
    }

    const { error: err } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (err) throw new Error(friendlyAuthError(err.message));
    // Ask the server who this is now (it also sets the role hint the
    // middleware routes on), so the next page is the right one at once.
    const me = await fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => r.json())
      .catch(() => null);
    afterSignIn(me?.user?.role);
  }

  /**
   * A fresh log-in asks for the terms again (client, 9 November 2026).
   * A customer's are marked due here so they open straight away; staff
   * go straight to their console and are never asked.
   */
  function afterSignIn(role: string | undefined): void {
    if (role === "client") markTermsDue();
    else forgetTermsAcceptance();
    const under = (p: string) => redirectTo === p || redirectTo.startsWith(`${p}/`);
    let dest = redirectTo;
    if ((role === "admin" || role === "employee") && !under("/admin") && !under("/finance")) dest = "/admin";
    if (role === "accountant" && !under("/finance")) dest = "/finance";
    setStatus("ok");
    router.replace(dest);
    router.refresh();
  }

  async function handleDemo(): Promise<void> {
    const url = mode === "signup" ? "/api/auth/register" : "/api/auth/login";
    const body =
      mode === "signup"
        ? {
            name,
            first_name: firstName.trim(),
            last_name: lastName.trim(),
            email,
            country,
            organization: company.trim() || undefined,
            password,
            confirm_password: confirm,
          }
        : { email, password };

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const j = await res.json().catch(() => ({}));

    if (!res.ok || !j.ok) {
      throw new Error(j?.error ?? (mode === "signup" ? "Registration failed." : "Log in failed."));
    }

    afterSignIn(j?.user?.role);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (mode === "signup" && passwordProblem(password)) {
      setStatus("err");
      setError(passwordProblem(password));
      return;
    }
    if (mode === "signup" && password !== confirm) {
      setStatus("err");
      setError("The two passwords don't match.");
      return;
    }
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
      {mode === "signup" ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField label="Country / Region" value={country} onChange={setCountry} options={COUNTRIES} required />
          <Field
            label="Company name"
            hint="optional"
            placeholder="Optional"
            value={company}
            onChange={setCompany}
            autoComplete="organization"
          />
        </div>
      ) : null}
      {mode === "signup" ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Password"
            type="password"
            value={password}
            onChange={setPassword}
            required
            minLength={PASSWORD_MIN}
            autoComplete="new-password"
            describedBy="pw-rules"
          />
          <Field
            label="Confirm password"
            type="password"
            value={confirm}
            onChange={setConfirm}
            required
            minLength={PASSWORD_MIN}
            autoComplete="new-password"
          />
          <div className="sm:col-span-2">
            <PasswordChecklist id="pw-rules" password={password} />
          </div>
        </div>
      ) : (
        <Field label="Password" type="password" value={password} onChange={setPassword} required />
      )}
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
        {/* The client's words for the two buttons, 9 November 2026:
            "Log In" on the Log In page, "Sign In" on the Register page. */}
        {status === "loading"
          ? mode === "signup"
            ? "Registering…"
            : "Logging in…"
          : mode === "signup"
          ? "Sign In"
          : "Log In"}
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

function FieldLabel({ label, required, hint }: { label: string; required?: boolean; hint?: string }) {
  return (
    <span className="text-xs font-semibold uppercase tracking-[0.1em] text-ink-400">
      {label}
      {required ? (
        <span aria-hidden className="ml-1 text-maroon-800">*</span>
      ) : null}
      {hint ? <span className="sr-only"> ({hint})</span> : null}
    </span>
  );
}

function SelectField({
  label,
  value,
  onChange,
  options,
  required,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: readonly string[];
  required?: boolean;
}) {
  const id = React.useId();
  return (
    <label htmlFor={id} className="block">
      <FieldLabel label={label} required={required} />
      <select
        id={id}
        value={value}
        required={required}
        autoComplete="country-name"
        onChange={(e) => onChange(e.target.value)}
        className="mt-1.5 w-full rounded-2xl border border-cocoa-700/15 bg-white px-4 py-3 text-sm text-ink-900 outline-none transition focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10"
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  required,
  minLength,
  hint,
  placeholder,
  autoComplete,
  describedBy,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  required?: boolean;
  minLength?: number;
  hint?: string;
  placeholder?: string;
  autoComplete?: string;
  describedBy?: string;
}) {
  const id = React.useId();
  return (
    <label htmlFor={id} className="block">
      <FieldLabel label={label} required={required} hint={hint} />
      <input
        id={id}
        type={type}
        value={value}
        required={required}
        minLength={minLength}
        aria-describedby={describedBy}
        placeholder={placeholder}
        autoComplete={
          autoComplete ??
          (type === "password"
            ? "current-password"
            : type === "email"
            ? "email"
            : undefined)
        }
        onChange={(e) => onChange(e.target.value)}
        className="mt-1.5 w-full rounded-2xl border border-cocoa-700/15 bg-white px-4 py-3 text-sm text-ink-900 outline-none transition focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10"
      />
    </label>
  );
}
