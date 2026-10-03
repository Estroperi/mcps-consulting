"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { IconClose, IconPlus, IconSearch } from "@/components/icons/Icon";

export type RosterStatus = "active" | "no_account" | "paused";

export type RosterRow = {
  id: string;
  name: string;
  email: string;
  status: RosterStatus;
};

const STATUS: Record<RosterStatus, { label: string; tone: string; title: string }> = {
  active: {
    label: "Active access",
    tone: "bg-emerald-100 text-emerald-900",
    title: "Signed up — can open this project's connected courses",
  },
  no_account: {
    label: "Needs to sign up",
    tone: "bg-gold-500/20 text-cocoa-900",
    title: "Gets access once they sign up with this email",
  },
  paused: {
    label: "Paused",
    tone: "bg-bone-100 text-ink-400",
    title: "The project isn't active, so its courses are closed",
  },
};

function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .map((p) => p[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || "?"
  );
}

/**
 * "Enrolled employees" on a project's admin page, and the roster behind it
 * (the client's review of 3 October 2026): the client company's people who
 * can open the courses connected to this project. The card shows the first
 * few; "View all" opens the whole roster, where people are added and
 * removed.
 */
export function ProjectRoster({ leadId, rows }: { leadId: string; rows: RosterRow[] }) {
  const [open, setOpen] = React.useState(false);
  const preview = rows.slice(0, 5);

  return (
    <>
      <div className="card p-5">
        <p className="text-center text-xs font-bold uppercase tracking-[0.2em] text-ink-900">
          Enrolled employees
        </p>
        {rows.length === 0 ? (
          <p className="mt-3 text-center text-xs text-ink-400">
            No one yet. Add the client&rsquo;s employees so they can open this
            project&rsquo;s courses.
          </p>
        ) : (
          <ul className="mt-3 space-y-1 text-center text-sm text-ink-700">
            {preview.map((r) => (
              <li key={r.id} className="truncate">
                {r.name}
              </li>
            ))}
            {rows.length > preview.length ? (
              <li className="text-xs text-ink-400">+{rows.length - preview.length} more</li>
            ) : null}
          </ul>
        )}
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mt-4 w-full rounded-full bg-maroon-800 px-4 py-2 text-xs font-medium text-cream-50 transition hover:bg-maroon-700"
        >
          {rows.length === 0 ? "Add participants" : "View all"}
        </button>
      </div>

      <AnimatePresence>
        {open ? <RosterDialog leadId={leadId} rows={rows} onClose={() => setOpen(false)} /> : null}
      </AnimatePresence>
    </>
  );
}

function RosterDialog({
  leadId,
  rows,
  onClose,
}: {
  leadId: string;
  rows: RosterRow[];
  onClose: () => void;
}) {
  const router = useRouter();
  const [list, setList] = React.useState(rows);
  const [query, setQuery] = React.useState("");
  const [adding, setAdding] = React.useState(rows.length === 0);
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [busy, setBusy] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => setList(rows), [rows]);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const q = query.trim().toLowerCase();
  const shown = list.filter(
    (r) => !q || r.name.toLowerCase().includes(q) || r.email.includes(q),
  );
  const activeCount = list.filter((r) => r.status === "active").length;

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy("add");
    setError(null);
    try {
      const res = await fetch(`/api/admin/project-leads/${encodeURIComponent(leadId)}/participants`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email }),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !j.ok) {
        setError(j.error ?? "Couldn't add them. Try again.");
        return;
      }
      setName("");
      setEmail("");
      router.refresh();
    } catch {
      setError("Network error — check your connection.");
    } finally {
      setBusy(null);
    }
  }

  async function remove(row: RosterRow) {
    if (!window.confirm(`Remove ${row.name} from this project? They lose access to its courses.`)) return;
    setBusy(row.id);
    setError(null);
    try {
      const res = await fetch(
        `/api/admin/project-leads/${encodeURIComponent(leadId)}/participants/${encodeURIComponent(row.id)}`,
        { method: "DELETE" },
      );
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !j.ok) {
        setError(j.error ?? "Couldn't remove them. Try again.");
        return;
      }
      setList((prev) => prev.filter((r) => r.id !== row.id));
      router.refresh();
    } catch {
      setError("Network error — check your connection.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      className="fixed inset-0 z-50 grid place-items-center bg-cocoa-900/40 p-4 backdrop-blur-sm"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="Team roster and course access"
        initial={{ opacity: 0, y: 10, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 6, scale: 0.98 }}
        transition={{ duration: 0.18 }}
        className="flex max-h-[calc(100vh-2rem)] w-full max-w-3xl flex-col overflow-hidden rounded-3xl bg-cream-50 shadow-warm-glow"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 px-6 pt-6">
          <div>
            <p className="flex items-center gap-2 text-xs">
              <span className="rounded-full bg-maroon-50 px-2.5 py-0.5 text-[0.6rem] font-bold uppercase tracking-[0.18em] text-maroon-800">
                Company roster
              </span>
              <span className="text-ink-400">
                {list.length} {list.length === 1 ? "member" : "members"} · {activeCount} with active access
              </span>
            </p>
            <h2 className="mt-2 font-display text-2xl text-ink-900">Team Roster &amp; Course Access</h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAdding((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full bg-maroon-800 px-4 py-2 text-xs font-medium text-cream-50 transition hover:bg-maroon-700"
            >
              <IconPlus className="h-3.5 w-3.5" />
              Add participant
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="grid h-9 w-9 place-items-center rounded-full text-ink-400 transition hover:bg-bone-100 hover:text-ink-900"
            >
              <IconClose className="h-4 w-4" />
            </button>
          </div>
        </div>

        {adding ? (
          <form onSubmit={add} className="mx-6 mt-4 grid gap-2 rounded-2xl border border-cocoa-700/10 bg-bone-50 p-3 sm:grid-cols-[1fr_1fr_auto]">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={120}
              placeholder="Full name"
              className="rounded-xl border border-cocoa-700/15 bg-white px-3 py-2 text-sm outline-none focus:border-maroon-700"
            />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              maxLength={200}
              placeholder="Work email"
              className="rounded-xl border border-cocoa-700/15 bg-white px-3 py-2 text-sm outline-none focus:border-maroon-700"
            />
            <button
              type="submit"
              disabled={busy === "add"}
              className="rounded-xl bg-maroon-800 px-4 py-2 text-xs font-medium text-cream-50 transition hover:bg-maroon-700 disabled:opacity-50"
            >
              {busy === "add" ? "Adding…" : "Add"}
            </button>
            <p className="text-[0.7rem] text-ink-400 sm:col-span-3">
              They open the project&rsquo;s courses by signing up or logging in with this email.
            </p>
          </form>
        ) : null}

        <div className="px-6 pt-4">
          <label className="flex max-w-xs items-center gap-2 rounded-full border border-cocoa-700/15 bg-white px-3 py-1.5">
            <IconSearch className="h-4 w-4 text-ink-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search team members…"
              className="w-full bg-transparent text-sm outline-none placeholder:text-ink-400"
            />
          </label>
        </div>

        {error ? (
          <p role="alert" className="px-6 pt-3 text-xs font-medium text-maroon-800">
            {error}
          </p>
        ) : null}

        <div className="mt-4 min-h-0 flex-1 overflow-y-auto px-6 pb-6">
          <div className="overflow-hidden rounded-2xl border border-cocoa-700/10 bg-white">
            <table className="w-full text-sm">
              <thead className="bg-bone-50 text-left text-[0.6rem] uppercase tracking-[0.18em] text-ink-400">
                <tr>
                  <th className="px-4 py-3 font-semibold">Participant name</th>
                  <th className="px-4 py-3 font-semibold">Email address</th>
                  <th className="px-4 py-3 font-semibold">Access status</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cocoa-700/5">
                {shown.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-xs text-ink-400">
                      {list.length === 0 ? "No participants yet." : `No one matches “${query}”.`}
                    </td>
                  </tr>
                ) : (
                  shown.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-3">
                        <span className="flex items-center gap-2.5">
                          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-maroon-50 text-[0.65rem] font-semibold text-maroon-800">
                            {initials(r.name)}
                          </span>
                          <span className="font-medium text-ink-900">{r.name}</span>
                        </span>
                      </td>
                      <td className="px-4 py-3 text-ink-700">{r.email}</td>
                      <td className="px-4 py-3">
                        <span
                          title={STATUS[r.status].title}
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[0.65rem] font-semibold",
                            STATUS[r.status].tone,
                          )}
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
                          {STATUS[r.status].label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => remove(r)}
                          disabled={busy === r.id}
                          aria-label={`Remove ${r.name}`}
                          className="inline-grid h-8 w-8 place-items-center rounded-full text-ink-400 transition hover:bg-maroon-50 hover:text-maroon-800 disabled:opacity-40"
                        >
                          <TrashIcon />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

function TrashIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden>
      <path d="M4 7h16M10 11v6M14 11v6M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
    </svg>
  );
}
