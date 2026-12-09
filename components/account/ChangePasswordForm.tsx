"use client";

import * as React from "react";
import { PASSWORD_MIN, passwordProblem } from "@/lib/accounts";
import { PasswordChecklist } from "@/components/auth/PasswordChecklist";
import { IconCheck } from "@/components/icons/Icon";

/**
 * Change password, in every role's Manage profile. The current password
 * first, then the new one twice; the person stays signed in afterwards.
 */
export function ChangePasswordForm() {
  const [current, setCurrent] = React.useState("");
  const [next, setNext] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setDone(false);
    const problem = passwordProblem(next);
    if (problem) {
      setError(problem);
      return;
    }
    if (next !== confirm) {
      setError("The two new passwords don't match.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/account/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ current, next, confirm }),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !j.ok) {
        setError(j.error ?? "The password couldn't be changed. Try again.");
        return;
      }
      setDone(true);
      setCurrent("");
      setNext("");
      setConfirm("");
    } catch {
      setError("Network error — check your connection.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <PasswordInput label="Current password" value={current} onChange={setCurrent} autoComplete="current-password" />
      <div className="grid gap-4 sm:grid-cols-2">
        <PasswordInput
          label="New password"
          value={next}
          onChange={setNext}
          autoComplete="new-password"
          minLength={PASSWORD_MIN}
          describedBy="pw-rules-change"
        />
        <PasswordInput
          label="Confirm new password"
          value={confirm}
          onChange={setConfirm}
          autoComplete="new-password"
          minLength={PASSWORD_MIN}
        />
      </div>
      <PasswordChecklist id="pw-rules-change" password={next} />
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={busy} className="btn-primary disabled:opacity-60">
          {busy ? "Saving…" : "Update password"}
        </button>
        {done ? (
          <span role="status" className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-800">
            <IconCheck className="h-4 w-4" /> Password updated.
          </span>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="rounded-2xl bg-maroon-50 px-4 py-3 text-xs text-maroon-800">
          {error}
        </p>
      ) : null}
    </form>
  );
}

function PasswordInput({
  label,
  value,
  onChange,
  autoComplete,
  minLength,
  describedBy,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  minLength?: number;
  describedBy?: string;
}) {
  const id = React.useId();
  return (
    <label htmlFor={id} className="block">
      <span className="text-xs font-semibold uppercase tracking-[0.1em] text-ink-400">{label}</span>
      <input
        id={id}
        type="password"
        value={value}
        required
        minLength={minLength}
        aria-describedby={describedBy}
        autoComplete={autoComplete}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1.5 w-full rounded-2xl border border-cocoa-700/15 bg-white px-4 py-3 text-sm text-ink-900 outline-none transition focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10"
      />
    </label>
  );
}
