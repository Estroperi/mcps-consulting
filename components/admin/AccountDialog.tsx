"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { COUNTRIES } from "@/lib/countries";
import { PASSWORD_MIN } from "@/lib/accounts";
import { IconCheck, IconClose } from "@/components/icons/Icon";

export type RoleId = "client" | "admin" | "employee" | "accountant";

export type EditableAccount = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  roleId: RoleId;
  country: string | null;
  company: string | null;
};

const ROLE_LABEL: Record<RoleId, string> = {
  client: "Customer",
  accountant: "Accountant",
  admin: "Admin",
  employee: "Employee",
};

/** Twelve characters from a set with no look-alikes (no 0/O, 1/l/I). */
function makePassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const bytes = new Uint32Array(12);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

/**
 * Add account and Edit account, in Manage User Accounts (the client's
 * request of 8 October 2026). One form for both. A new account signs in
 * with the temporary password typed or generated here, shown once after
 * it is made so the admin can pass it on; when editing, the password is
 * left alone unless a new one is typed.
 */
export function AccountDialog({
  open,
  mode,
  account,
  defaultRole,
  isSelf,
  onClose,
  onSaved,
}: {
  open: boolean;
  mode: "add" | "edit";
  account?: EditableAccount | null;
  defaultRole?: RoleId;
  /** Editing your own account: the role can't be changed. */
  isSelf?: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);

  const [firstName, setFirstName] = React.useState("");
  const [lastName, setLastName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [role, setRole] = React.useState<RoleId>("client");
  const [country, setCountry] = React.useState("");
  const [company, setCompany] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [made, setMade] = React.useState<{ email: string; password: string } | null>(null);
  const [copied, setCopied] = React.useState(false);
  const first = React.useRef<HTMLInputElement>(null);

  // Fill the form each time it opens.
  React.useEffect(() => {
    if (!open) return;
    setFirstName(account?.firstName ?? "");
    setLastName(account?.lastName ?? "");
    setEmail(account?.email ?? "");
    setRole(account?.roleId ?? defaultRole ?? "client");
    setCountry(account?.country ?? (mode === "add" ? "Philippines" : ""));
    setCompany(account?.company ?? "");
    setPassword(mode === "add" ? makePassword() : "");
    setError(null);
    setMade(null);
    setCopied(false);
    setBusy(false);
  }, [open, account, defaultRole, mode]);

  React.useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const t = window.setTimeout(() => first.current?.focus(), 60);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, busy, onClose]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const body = {
      first_name: firstName,
      last_name: lastName,
      email,
      role,
      country: country || null,
      organization: company || null,
      password: password || undefined,
    };
    try {
      const res = await fetch(mode === "add" ? "/api/admin/accounts" : `/api/admin/accounts/${encodeURIComponent(account!.id)}`, {
        method: mode === "add" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !j.ok) {
        setError(j.error ?? "That didn't save. Try again.");
        return;
      }
      onSaved();
      if (mode === "add" || password) {
        // Shown once, so the admin can pass it on.
        setMade({ email: email.trim().toLowerCase(), password });
      } else {
        onClose();
      }
    } catch {
      setError("Network error — check your connection.");
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!made) return;
    const text = `Email: ${made.email}\nTemporary password: ${made.password}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  const roleChoices: RoleId[] = ["client", "accountant", "admin", ...(account?.roleId === "employee" ? (["employee"] as RoleId[]) : [])];
  const fieldBase =
    "w-full rounded-2xl border border-cocoa-700/15 bg-white px-4 py-2.5 text-sm text-ink-900 outline-none transition focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10 disabled:bg-bone-100 disabled:text-ink-400";
  const field = `mt-1.5 ${fieldBase}`;
  const label = "text-xs font-semibold uppercase tracking-[0.16em] text-ink-400";

  if (!mounted) return null;
  return createPortal(
    <AnimatePresence>
      {open ? (
        <motion.div
          key="backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[80] grid place-items-center overflow-y-auto bg-ink-900/45 p-4 backdrop-blur-sm"
          onClick={() => (busy ? null : onClose())}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="account-dialog-title"
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
            className="my-6 w-full max-w-lg rounded-3xl border border-cocoa-700/10 bg-bone-50 p-6 shadow-warm-glow sm:p-7"
          >
            <div className="flex items-start justify-between gap-4">
              <h2 id="account-dialog-title" className="font-display text-2xl text-ink-900">
                {made ? (mode === "add" ? "Account added" : "Account saved") : mode === "add" ? "Add account" : "Edit account"}
              </h2>
              <button
                type="button"
                aria-label="Close"
                disabled={busy}
                onClick={onClose}
                className="-mr-2 -mt-1 rounded-full p-2 text-ink-400 transition hover:bg-bone-100 hover:text-ink-900"
              >
                <IconClose className="h-5 w-5" />
              </button>
            </div>

            {made ? (
              <div className="mt-4 space-y-4">
                <p className="text-sm leading-relaxed text-ink-400">
                  Give them their email and this temporary password. They can change it in their own
                  Manage profile once they&rsquo;ve signed in. It isn&rsquo;t shown again.
                </p>
                <dl className="space-y-2 rounded-2xl border border-cocoa-700/10 bg-white p-4 text-sm">
                  <div className="flex flex-wrap justify-between gap-2">
                    <dt className="text-ink-400">Email</dt>
                    <dd className="select-all font-medium text-ink-900">{made.email}</dd>
                  </div>
                  <div className="flex flex-wrap justify-between gap-2">
                    <dt className="text-ink-400">Temporary password</dt>
                    <dd className="select-all font-mono font-medium tracking-wide text-ink-900">{made.password}</dd>
                  </div>
                </dl>
                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    onClick={copy}
                    className="inline-flex items-center gap-1.5 rounded-full border border-cocoa-700/15 bg-white px-5 py-2.5 text-sm font-medium text-ink-900 transition hover:border-maroon-700/40"
                  >
                    {copied ? (
                      <>
                        <IconCheck className="h-4 w-4 text-emerald-700" /> Copied
                      </>
                    ) : (
                      "Copy both"
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-full bg-maroon-800 px-5 py-2.5 text-sm font-semibold text-cream-50 transition hover:bg-maroon-700"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={submit} className="mt-5 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block" htmlFor="acc-first">
                    <span className={label}>First name</span>
                    <input id="acc-first" ref={first} required value={firstName} onChange={(e) => setFirstName(e.target.value)} className={field} autoComplete="off" />
                  </label>
                  <label className="block" htmlFor="acc-last">
                    <span className={label}>Last name</span>
                    <input id="acc-last" required value={lastName} onChange={(e) => setLastName(e.target.value)} className={field} autoComplete="off" />
                  </label>
                </div>
                <label className="block" htmlFor="acc-email">
                  <span className={label}>Email</span>
                  <input id="acc-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={field} autoComplete="off" />
                </label>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block" htmlFor="acc-role">
                    <span className={label}>Role</span>
                    <select id="acc-role" value={role} disabled={isSelf} onChange={(e) => setRole(e.target.value as RoleId)} className={field}>
                      {roleChoices.map((r) => (
                        <option key={r} value={r}>
                          {ROLE_LABEL[r]}
                        </option>
                      ))}
                    </select>
                    {isSelf ? <span className="mt-1 block text-xs text-ink-400">You can&rsquo;t change your own role.</span> : null}
                  </label>
                  <label className="block" htmlFor="acc-country">
                    <span className={label}>Country / Region</span>
                    <select id="acc-country" value={country} onChange={(e) => setCountry(e.target.value)} className={field}>
                      <option value="">Not given</option>
                      {COUNTRIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <label className="block" htmlFor="acc-company">
                  <span className={label}>Company name</span>
                  <input id="acc-company" value={company} placeholder="Optional" onChange={(e) => setCompany(e.target.value)} className={field} autoComplete="off" />
                </label>
                <label className="block" htmlFor="acc-password">
                  <span className={label}>{mode === "add" ? "Temporary password" : "New temporary password"}</span>
                  <span className="mt-1.5 flex gap-2">
                    <input
                      id="acc-password"
                      value={password}
                      required={mode === "add"}
                      minLength={PASSWORD_MIN}
                      placeholder={mode === "add" ? "" : "Unchanged"}
                      onChange={(e) => setPassword(e.target.value)}
                      className={`${fieldBase} font-mono placeholder:font-sans`}
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      onClick={() => setPassword(makePassword())}
                      className="shrink-0 rounded-2xl border border-cocoa-700/15 bg-white px-3.5 text-xs font-semibold text-ink-900 transition hover:border-maroon-700/40"
                    >
                      Generate
                    </button>
                  </span>
                  <span className="mt-1 block text-xs text-ink-400">
                    {mode === "add"
                      ? `At least ${PASSWORD_MIN} characters. They change it in their own Manage profile.`
                      : `Leave it blank to keep their password, or set one of at least ${PASSWORD_MIN} characters.`}
                  </span>
                </label>

                {error ? (
                  <p role="alert" className="rounded-2xl bg-maroon-50 px-4 py-3 text-xs text-maroon-800">
                    {error}
                  </p>
                ) : null}

                <div className="flex flex-wrap justify-end gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={onClose}
                    className="rounded-full border border-cocoa-700/15 bg-white px-5 py-2.5 text-sm font-medium text-ink-900 transition hover:border-maroon-700/40 disabled:opacity-60"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-full bg-maroon-800 px-5 py-2.5 text-sm font-semibold text-cream-50 transition hover:bg-maroon-700 disabled:opacity-60"
                  >
                    {busy ? "Saving…" : mode === "add" ? "Add account" : "Save changes"}
                  </button>
                </div>
              </form>
            )}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
