"use client";

import * as React from "react";
import { createPortal } from "react-dom";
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
  /** One entry per connected course: percent done, or null if not started. */
  progress: { courseId: string; percent: number | null }[];
  /** Average across the connected courses (not started = 0), or null if none. */
  overall: number | null;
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
 * (the client's reviews of 3 and 4 October 2026): the client company's
 * people who can open the courses connected to this project, and how far
 * each of them is through those courses. The card shows the first few;
 * "View all" opens the roster, where people are added, removed and their
 * progress read.
 */
export function ProjectRoster({
  leadId,
  rows,
  courses,
  className,
}: {
  leadId: string;
  rows: RosterRow[];
  /** The project's connected courses, in the order the progress columns use. */
  courses: { id: string; title: string }[];
  className?: string;
}) {
  const [open, setOpen] = React.useState(false);
  // The pop-up is drawn into <body>: the card sits inside an animated
  // (transformed) wrapper, and a fixed overlay inside one is placed against
  // that wrapper instead of the screen — on a phone it opened halfway down
  // the page. Rendered only once mounted, since <body> exists only there.
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  const preview = rows.slice(0, 5);

  return (
    <>
      <div className={cn("card flex flex-col p-4", className)}>
        <p className="text-center text-[0.68rem] font-bold uppercase tracking-[0.18em] text-ink-900">
          Enrolled employees
        </p>
        {rows.length === 0 ? (
          <p className="mb-3 mt-3 text-center text-xs text-ink-400">
            No one yet. Add the client&rsquo;s employees so they can open this
            project&rsquo;s courses.
          </p>
        ) : (
          <ul className="mb-3 mt-3 space-y-1.5 text-sm text-ink-700">
            {preview.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-2">
                <span className="truncate">{r.name}</span>
                {r.overall !== null ? (
                  <span className="shrink-0 text-xs tabular-nums text-ink-400">{r.overall}%</span>
                ) : null}
              </li>
            ))}
            {rows.length > preview.length ? (
              <li className="text-center text-xs text-ink-400">+{rows.length - preview.length} more</li>
            ) : null}
          </ul>
        )}
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mt-auto w-full rounded-full bg-maroon-800 px-4 py-2 text-xs font-medium text-cream-50 transition hover:bg-maroon-700"
        >
          {rows.length === 0 ? "Add participants" : "View all"}
        </button>
      </div>

      {mounted
        ? createPortal(
            <AnimatePresence>
              {open ? (
                <RosterDialog leadId={leadId} rows={rows} courses={courses} onClose={() => setOpen(false)} />
              ) : null}
            </AnimatePresence>,
            document.body,
          )
        : null}
    </>
  );
}

function RosterDialog({
  leadId,
  rows,
  courses,
  onClose,
}: {
  leadId: string;
  rows: RosterRow[];
  courses: { id: string; title: string }[];
  onClose: () => void;
}) {
  const router = useRouter();
  const [tab, setTab] = React.useState<"members" | "progress">("members");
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

  // The page behind stays put while the roster is open.
  React.useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
    };
  }, []);

  const q = query.trim().toLowerCase();
  const shown = list.filter(
    (r) => !q || r.name.toLowerCase().includes(q) || r.email.includes(q),
  );
  const activeCount = list.filter((r) => r.status === "active").length;
  const withProgress = list.filter((r) => r.overall !== null);
  const average =
    withProgress.length === 0
      ? null
      : Math.round(withProgress.reduce((s, r) => s + (r.overall ?? 0), 0) / withProgress.length);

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
      className="fixed inset-0 z-50 grid place-items-center bg-cocoa-900/40 p-3 backdrop-blur-sm sm:p-4"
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
        className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-3xl flex-col overflow-hidden rounded-3xl bg-cream-50 shadow-warm-glow"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 pt-5 sm:px-6 sm:pt-6">
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
              <span className="rounded-full bg-maroon-50 px-2.5 py-0.5 text-[0.6rem] font-bold uppercase tracking-[0.18em] text-maroon-800">
                Company roster
              </span>
              <span className="text-ink-400">
                {list.length} {list.length === 1 ? "member" : "members"} · {activeCount} with active access
              </span>
            </p>
            <h2 className="mt-2 font-display text-xl text-ink-900 sm:text-2xl">Team Roster &amp; Course Access</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-ink-400 transition hover:bg-bone-100 hover:text-ink-900"
          >
            <IconClose className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs: who is on the roster, and how far they are */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-4 sm:px-6">
          <div role="tablist" className="inline-flex rounded-full border border-cocoa-700/15 bg-white p-1">
            {(
              [
                ["members", "Members"],
                ["progress", "Course progress"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-xs font-medium transition",
                  tab === id ? "bg-maroon-800 text-cream-50" : "text-ink-700 hover:text-maroon-800",
                )}
              >
                {label}
              </button>
            ))}
          </div>
          {tab === "members" ? (
            <button
              type="button"
              onClick={() => setAdding((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full bg-maroon-800 px-4 py-2 text-xs font-medium text-cream-50 transition hover:bg-maroon-700"
            >
              <IconPlus className="h-3.5 w-3.5" />
              Add participant
            </button>
          ) : null}
        </div>

        {tab === "members" && adding ? (
          <form
            onSubmit={add}
            className="mx-5 mt-4 grid gap-2 rounded-2xl border border-cocoa-700/10 bg-bone-50 p-3 sm:mx-6 sm:grid-cols-[1fr_1fr_auto]"
          >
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

        <div className="px-5 pt-4 sm:px-6">
          <label className="flex items-center gap-2 rounded-full border border-cocoa-700/15 bg-white px-3 py-1.5 sm:max-w-xs">
            <IconSearch className="h-4 w-4 text-ink-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search team members…"
              className="w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-ink-400"
            />
          </label>
        </div>

        {error ? (
          <p role="alert" className="px-5 pt-3 text-xs font-medium text-maroon-800 sm:px-6">
            {error}
          </p>
        ) : null}

        <div className="mt-4 min-h-0 flex-1 overflow-y-auto px-5 pb-5 sm:px-6 sm:pb-6">
          {tab === "members" ? (
            <MembersList rows={shown} total={list.length} query={query} busy={busy} onRemove={remove} />
          ) : (
            <ProgressList rows={shown} total={list.length} query={query} courses={courses} average={average} />
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

/**
 * The roster itself. A row per person; on a phone the email and status
 * drop under the name instead of running off the side of the screen.
 */
function MembersList({
  rows,
  total,
  query,
  busy,
  onRemove,
}: {
  rows: RosterRow[];
  total: number;
  query: string;
  busy: string | null;
  onRemove: (row: RosterRow) => void;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-cocoa-700/10 bg-white">
      <div className="hidden grid-cols-[minmax(0,1.1fr)_minmax(0,1.3fr)_9rem_3rem] gap-3 bg-bone-50 px-4 py-3 text-[0.6rem] font-semibold uppercase tracking-[0.18em] text-ink-400 sm:grid">
        <span>Participant name</span>
        <span>Email address</span>
        <span>Access status</span>
        <span className="text-right">Actions</span>
      </div>
      {rows.length === 0 ? (
        <p className="px-4 py-8 text-center text-xs text-ink-400">
          {total === 0 ? "No participants yet." : `No one matches “${query}”.`}
        </p>
      ) : (
        <ul className="divide-y divide-cocoa-700/5">
          {rows.map((r) => (
            <li
              key={r.id}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 px-4 py-3 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1.3fr)_9rem_3rem]"
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-maroon-50 text-[0.65rem] font-semibold text-maroon-800">
                  {initials(r.name)}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-ink-900">{r.name}</span>
                  <span className="block truncate text-xs text-ink-400 sm:hidden">{r.email}</span>
                </span>
              </span>
              <span className="hidden truncate text-sm text-ink-700 sm:block">{r.email}</span>
              <span className="col-start-1 row-start-2 sm:col-start-auto sm:row-start-auto">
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
              </span>
              <span className="col-start-2 row-span-2 row-start-1 text-right sm:col-start-auto sm:row-span-1 sm:row-start-auto">
                <button
                  type="button"
                  onClick={() => onRemove(r)}
                  disabled={busy === r.id}
                  aria-label={`Remove ${r.name}`}
                  className="inline-grid h-8 w-8 place-items-center rounded-full text-ink-400 transition hover:bg-maroon-50 hover:text-maroon-800 disabled:opacity-40"
                >
                  <TrashIcon />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * How far each person is through the project's courses (the client's
 * review of 4 October 2026): an overall percentage, and one bar per
 * connected course. A course they haven't opened reads "Not started";
 * someone without an account yet can't have started anything.
 */
function ProgressList({
  rows,
  total,
  query,
  courses,
  average,
}: {
  rows: RosterRow[];
  total: number;
  query: string;
  courses: { id: string; title: string }[];
  average: number | null;
}) {
  if (courses.length === 0) {
    return (
      <p className="rounded-2xl border-2 border-dashed border-cocoa-700/15 p-8 text-center text-xs text-ink-400">
        No courses are connected to this project yet, so there&rsquo;s no progress to show. Open a
        course in Courses and grant this company access.
      </p>
    );
  }
  return (
    <div className="space-y-3">
      <p className="text-xs text-ink-400">
        {courses.length} connected {courses.length === 1 ? "course" : "courses"}
        {average !== null ? (
          <>
            {" "}
            · team average <span className="font-semibold text-ink-900">{average}%</span> complete
          </>
        ) : null}
        . Progress is the lessons each person has marked done.
      </p>
      {rows.length === 0 ? (
        <p className="rounded-2xl border border-cocoa-700/10 bg-white px-4 py-8 text-center text-xs text-ink-400">
          {total === 0 ? "No participants yet." : `No one matches “${query}”.`}
        </p>
      ) : (
        <ul className="space-y-3">
          {rows.map((r) => (
            <li key={r.id} className="rounded-2xl border border-cocoa-700/10 bg-white p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="flex min-w-0 items-center gap-2.5">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-maroon-50 text-[0.65rem] font-semibold text-maroon-800">
                    {initials(r.name)}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-ink-900">{r.name}</span>
                    <span className="block truncate text-xs text-ink-400">{r.email}</span>
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block font-display text-xl tabular-nums text-ink-900">{r.overall ?? 0}%</span>
                  <span className="block text-[0.6rem] uppercase tracking-[0.16em] text-ink-400">overall</span>
                </span>
              </div>
              {r.status === "no_account" ? (
                <p className="mt-3 text-xs text-ink-400">Hasn&rsquo;t signed up yet, so no course is started.</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {courses.map((c) => {
                    const p = r.progress.find((x) => x.courseId === c.id)?.percent ?? null;
                    return (
                      <li key={c.id}>
                        <div className="flex items-center justify-between gap-3 text-xs">
                          <span className="truncate text-ink-700">{c.title}</span>
                          <span className="shrink-0 tabular-nums text-ink-400">
                            {p === null ? "Not started" : `${p}%`}
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-bone-100">
                          <div style={{ width: `${p ?? 0}%` }} className="h-full bg-maroon-700" />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function TrashIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden>
      <path d="M4 7h16M10 11v6M14 11v6M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
    </svg>
  );
}
