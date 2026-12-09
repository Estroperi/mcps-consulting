"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { COUNTRIES } from "@/lib/countries";
import { PASSWORD_MIN } from "@/lib/accounts";
import { PasswordChecklist } from "@/components/auth/PasswordChecklist";
import { IconCheck, IconClose } from "@/components/icons/Icon";
import { cn } from "@/lib/utils";

export type RoleId = "client" | "admin" | "employee" | "accountant";

export type EditableAccount = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  roleId: RoleId;
  country: string | null;
  company: string | null;
  status: "active" | "deactivated" | "blocked" | "deleted";
};

const ROLE_LABEL: Record<RoleId, string> = {
  client: "Customer",
  accountant: "Accountant",
  admin: "Consultant",
  employee: "Employee",
};

/** Twelve characters from a set with no look-alikes (no 0/O, 1/l/I). */
function makePassword(): string {
  // One of each kind the password rules ask for, then the rest from
  // all of them, then shuffled, so a generated password always passes.
  const sets = ["ABCDEFGHJKLMNPQRSTUVWXYZ", "abcdefghijkmnpqrstuvwxyz", "23456789", "!@#$%*?"];
  const all = sets.join("");
  const bytes = new Uint32Array(24);
  crypto.getRandomValues(bytes);
  const out = sets.map((s, i) => s[bytes[i] % s.length]);
  for (let i = 4; i < 12; i++) out.push(all[bytes[i] % all.length]);
  for (let i = out.length - 1; i > 0; i--) {
    const j = bytes[12 + (i % 12)] % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out.join("");
}

/**
 * Add account and Edit account, in Manage User Accounts.
 *
 * As the client's list of 10 October 2026 has it:
 *   Add   an accountant — the only role there is to give, so there is no
 *         role to choose. Every field is required, the company included,
 *         and the temporary password has a Copy button at the end of its
 *         box once there is something in it.
 *   Edit  a staff account's first and last name, email and company. The
 *         role can't be changed. Deactivate sits at the foot of the form
 *         and turns into Activate (11 October 2026; it read Block /
 *         Unblock): a deactivated account can't sign in, and one activated
 *         again signs in with its old email and password.
 */
export function AccountDialog({
  open,
  mode,
  account,
  isSelf,
  onClose,
  onSaved,
}: {
  open: boolean;
  mode: "add" | "edit";
  account?: EditableAccount | null;
  /** Editing your own account: no Block. */
  isSelf?: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);

  const [firstName, setFirstName] = React.useState("");
  const [lastName, setLastName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [country, setCountry] = React.useState("");
  const [company, setCompany] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [made, setMade] = React.useState<{ email: string; password: string } | null>(null);
  const [copied, setCopied] = React.useState<"password" | "both" | null>(null);
  const [blocked, setBlocked] = React.useState(false);
  const [blocking, setBlocking] = React.useState(false);
  const first = React.useRef<HTMLInputElement>(null);

  // Fill the form each time it opens.
  React.useEffect(() => {
    if (!open) return;
    setFirstName(account?.firstName ?? "");
    setLastName(account?.lastName ?? "");
    setEmail(account?.email ?? "");
    setCountry(account?.country ?? (mode === "add" ? "Philippines" : ""));
    setCompany(account?.company ?? "");
    setPassword(mode === "add" ? makePassword() : "");
    setBlocked(account?.status === "deactivated");
    setError(null);
    setMade(null);
    setCopied(null);
    setBusy(false);
    setBlocking(false);
  }, [open, account, mode]);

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
    const body =
      mode === "add"
        ? {
            first_name: firstName,
            last_name: lastName,
            email,
            role: "accountant",
            country,
            organization: company,
            password,
          }
        : { first_name: firstName, last_name: lastName, email, organization: company };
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
      if (mode === "add") {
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

  async function toggleBlock() {
    if (!account) return;
    setBlocking(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/accounts/${encodeURIComponent(account.id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: blocked }),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !j.ok) {
        setError(j.error ?? "That didn't work. Try again.");
        return;
      }
      setBlocked((b) => !b);
      onSaved();
    } catch {
      setError("Network error — check your connection.");
    } finally {
      setBlocking(false);
    }
  }

  async function copy(text: string, which: "password" | "both") {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(which);
      window.setTimeout(() => setCopied((c) => (c === which ? null : c)), 1800);
    } catch {
      setCopied(null);
    }
  }

  const fieldBase =
    "w-full rounded-2xl border border-cocoa-700/15 bg-white px-4 py-2.5 text-sm text-ink-900 outline-none transition focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10 disabled:bg-bone-100 disabled:text-ink-400";
  const field = `mt-1.5 ${fieldBase}`;
  const label = "text-xs font-semibold uppercase tracking-[0.08em] text-ink-400";
  const req = <span aria-hidden className="ml-0.5 text-maroon-800">*</span>;
  const role: RoleId = mode === "add" ? "accountant" : account?.roleId ?? "accountant";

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
            className="w-full max-w-lg rounded-3xl border border-cocoa-700/10 bg-bone-50 p-6 shadow-warm-glow sm:p-7 max-h-[calc(100dvh-2rem)] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-4">
              <h2 id="account-dialog-title" className="font-display text-2xl text-ink-900">
                {made ? "Account added" : mode === "add" ? "Add account" : "Edit account"}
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
                <p className="text-sm leading-relaxed text-ink-400">Give them their email and this temporary password. It isn&rsquo;t shown again.</p>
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
                    onClick={() => copy(`Email: ${made.email}\nTemporary password: ${made.password}`, "both")}
                    className="inline-flex items-center gap-1.5 rounded-full border border-cocoa-700/15 bg-white px-5 py-2.5 text-sm font-medium text-ink-900 transition hover:border-maroon-700/40"
                  >
                    {copied === "both" ? (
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
                    <span className={label}>First name{req}</span>
                    <input id="acc-first" ref={first} required value={firstName} onChange={(e) => setFirstName(e.target.value)} className={field} autoComplete="off" />
                  </label>
                  <label className="block" htmlFor="acc-last">
                    <span className={label}>Last name{req}</span>
                    <input id="acc-last" required value={lastName} onChange={(e) => setLastName(e.target.value)} className={field} autoComplete="off" />
                  </label>
                </div>
                <label className="block" htmlFor="acc-email">
                  <span className={label}>Email{req}</span>
                  <input id="acc-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={field} autoComplete="off" />
                </label>
                <div className={cn("grid gap-4", mode === "add" && "sm:grid-cols-2")}>
                  {/* One role to give, so it's said rather than chosen. */}
                  <div>
                    <span className={label}>Role</span>
                    <p className={cn(field, "cursor-default bg-bone-100 text-ink-700")}>{ROLE_LABEL[role]}</p>
                  </div>
                  {mode === "add" ? (
                    <label className="block" htmlFor="acc-country">
                      <span className={label}>Country / Region{req}</span>
                      <select id="acc-country" required value={country} onChange={(e) => setCountry(e.target.value)} className={field}>
                        <option value="" disabled>
                          Choose one
                        </option>
                        {COUNTRIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : null}
                </div>
                <label className="block" htmlFor="acc-company">
                  <span className={label}>Company name{req}</span>
                  <input id="acc-company" required value={company} onChange={(e) => setCompany(e.target.value)} className={field} autoComplete="off" />
                </label>

                {mode === "add" ? (
                  <label className="block" htmlFor="acc-password">
                    <span className={label}>Temporary password{req}</span>
                    <span className="mt-1.5 flex gap-2">
                      {/* Copy sits at the end of the box, and only once
                          there's something in it to copy. */}
                      <span className="relative flex-1">
                        <input
                          id="acc-password"
                          value={password}
                          required
                          minLength={PASSWORD_MIN}
                          onChange={(e) => setPassword(e.target.value)}
                          className={cn(fieldBase, "font-mono", password && "pr-20")}
                          autoComplete="new-password"
                          aria-describedby="pw-rules-temp"
                        />
                        {password ? (
                          <button
                            type="button"
                            onClick={() => copy(password, "password")}
                            className="absolute right-1.5 top-1/2 inline-flex -translate-y-1/2 items-center gap-1 rounded-xl bg-bone-100 px-2.5 py-1.5 text-xs font-semibold text-ink-900 transition hover:bg-maroon-50 hover:text-maroon-800"
                          >
                            {copied === "password" ? (
                              <>
                                <IconCheck className="h-3.5 w-3.5 text-emerald-700" /> Copied
                              </>
                            ) : (
                              "Copy"
                            )}
                          </button>
                        ) : null}
                      </span>
                      <button
                        type="button"
                        onClick={() => setPassword(makePassword())}
                        className="shrink-0 rounded-2xl border border-cocoa-700/15 bg-white px-3.5 text-xs font-semibold text-ink-900 transition hover:border-maroon-700/40"
                      >
                        Generate
                      </button>
                    </span>
                    <span className="mt-1 block text-xs text-ink-400">
                      They change it in their own Manage profile. Generate makes one that meets every rule.
                    </span>
                  </label>
                ) : null}
                {mode === "add" ? (
                  <PasswordChecklist id="pw-rules-temp" password={password} />
                ) : null}

                {error ? (
                  <p role="alert" className="rounded-2xl bg-maroon-50 px-4 py-3 text-xs text-maroon-800">
                    {error}
                  </p>
                ) : null}

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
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

                {/* Deactivate, at the foot of the form, turning into Activate
                    (client, 11 October 2026 — it read Block / Unblock). */}
                {mode === "edit" && !isSelf ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-cocoa-700/10 pt-4">
                    <p className="text-xs text-ink-400">
                      {blocked
                        ? "This account can't sign in."
                        : "They can't sign in until it's activated again."}
                    </p>
                    <button
                      type="button"
                      onClick={toggleBlock}
                      disabled={blocking || busy}
                      className={cn(
                        "rounded-full px-5 py-2 text-sm font-semibold transition disabled:opacity-60",
                        blocked
                          ? "border border-cocoa-700/20 bg-white text-ink-900 hover:border-maroon-700/40"
                          : "border border-maroon-800/50 text-maroon-800 hover:bg-maroon-800 hover:text-cream-50",
                      )}
                    >
                      {blocking ? "Saving…" : blocked ? "Activate" : "Deactivate"}
                    </button>
                  </div>
                ) : null}
              </form>
            )}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
