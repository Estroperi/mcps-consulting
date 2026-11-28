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

/** A registered user who can be put on the roster. */
export type RosterPerson = {
  id: string;
  name: string;
  email: string;
  organization: string | null;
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
 * progress read. Since 11 October 2026 only registered users can be added,
 * picked from suggestions as their name or email is typed, and removing
 * someone asks first.
 */
export function ProjectRoster({
  leadId,
  rows,
  courses,
  people = [],
  className,
}: {
  leadId: string;
  rows: RosterRow[];
  /** The registered users who can be added. */
  people?: RosterPerson[];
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
        <p className="text-center text-[0.72rem] font-bold uppercase tracking-[0.1em] text-ink-900">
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
                <RosterDialog leadId={leadId} rows={rows} courses={courses} people={people} onClose={() => setOpen(false)} />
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
  people,
  onClose,
}: {
  leadId: string;
  rows: RosterRow[];
  courses: { id: string; title: string }[];
  people: RosterPerson[];
  onClose: () => void;
}) {
  const router = useRouter();
  const [tab, setTab] = React.useState<"members" | "progress">("members");
  const [list, setList] = React.useState(rows);
  const [query, setQuery] = React.useState("");
  const [adding, setAdding] = React.useState(rows.length === 0);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [confirming, setConfirming] = React.useState<RosterRow | null>(null);
  // Remounted after each add, so the boxes start empty.
  const [addKey, setAddKey] = React.useState(0);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => setList(rows), [rows]);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (confirming) setConfirming(null);
      else onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, confirming]);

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

  async function add(person: RosterPerson) {
    setBusy("add");
    setError(null);
    try {
      const res = await fetch(`/api/admin/project-leads/${encodeURIComponent(leadId)}/participants`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: person.name, email: person.email }),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !j.ok) {
        setError(j.error ?? "Couldn't add them. Try again.");
        return;
      }
      setAddKey((k) => k + 1);
      router.refresh();
    } catch {
      setError("Network error — check your connection.");
    } finally {
      setBusy(null);
    }
  }

  async function remove(row: RosterRow) {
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
      setConfirming(null);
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
        className="relative flex max-h-[calc(100dvh-1.5rem)] w-full max-w-3xl flex-col overflow-hidden rounded-3xl bg-cream-50 shadow-warm-glow"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 pt-5 sm:px-6 sm:pt-6">
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
              <span className="rounded-full bg-maroon-50 px-2.5 py-0.5 text-[0.7rem] font-bold uppercase tracking-[0.1em] text-maroon-800">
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
          <AddParticipant
            key={addKey}
            people={people}
            onRoster={new Set(list.map((r) => r.email.toLowerCase()))}
            busy={busy === "add"}
            onAdd={add}
          />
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
            <MembersList rows={shown} total={list.length} query={query} busy={busy} onRemove={setConfirming} />
          ) : (
            <ProgressList rows={shown} total={list.length} query={query} courses={courses} average={average} />
          )}
        </div>

        <AnimatePresence>
          {confirming ? (
            <ConfirmRemove
              row={confirming}
              busy={busy === confirming.id}
              onCancel={() => setConfirming(null)}
              onConfirm={() => remove(confirming)}
            />
          ) : null}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
}

/**
 * Adding someone to the roster (client, 11 October 2026): only a
 * registered user can be added. Typing in either box — full name or
 * registered email — drops down the registered users it matches, like a
 * browser's suggestions; picking one fills in both. Add stays off until a
 * registered user is picked.
 */
function AddParticipant({
  people,
  onRoster,
  busy,
  onAdd,
}: {
  people: RosterPerson[];
  /** Emails already on the roster — not offered again. */
  onRoster: Set<string>;
  busy: boolean;
  onAdd: (p: RosterPerson) => void;
}) {
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [focus, setFocus] = React.useState<"name" | "email" | null>(null);
  const [picked, setPicked] = React.useState<RosterPerson | null>(null);

  const free = people.filter((p) => !onRoster.has(p.email.toLowerCase()));
  const q = (focus === "email" ? email : name).trim().toLowerCase();
  const suggestions = q
    ? free
        .filter((p) =>
          focus === "email"
            ? p.email.toLowerCase().includes(q)
            : p.name.toLowerCase().split(/\s+/).some((w) => w.startsWith(q)) || p.name.toLowerCase().includes(q),
        )
        .slice(0, 6)
    : [];

  // Typing the whole of a registered name or email counts as picking it.
  React.useEffect(() => {
    if (picked && picked.name === name && picked.email === email) return;
    const byEmail = free.find((p) => p.email.toLowerCase() === email.trim().toLowerCase());
    const byName = free.filter((p) => p.name.toLowerCase() === name.trim().toLowerCase());
    if (byEmail && (!name.trim() || byEmail.name.toLowerCase() === name.trim().toLowerCase())) {
      setPicked(byEmail);
      if (!name.trim()) setName(byEmail.name);
    } else if (byName.length === 1 && !email.trim()) {
      setPicked(byName[0]);
      setEmail(byName[0].email);
    } else setPicked(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, email]);

  function pick(p: RosterPerson) {
    setPicked(p);
    setName(p.name);
    setEmail(p.email);
    setFocus(null);
  }

  const list = (which: "name" | "email") =>
    focus === which && suggestions.length > 0 ? (
      <ul
        role="listbox"
        className="absolute left-0 right-0 top-full z-20 mt-1 max-h-56 overflow-y-auto rounded-xl border border-cocoa-700/12 bg-cream-50 p-1 shadow-soft"
      >
        {suggestions.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              role="option"
              aria-selected={false}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(p)}
              className="block w-full rounded-lg px-3 py-1.5 text-left transition hover:bg-maroon-50"
            >
              <span className="block text-sm text-ink-900">{p.name}</span>
              <span className="block truncate text-xs text-ink-400">
                {p.email}
                {p.organization ? ` · ${p.organization}` : ""}
              </span>
            </button>
          </li>
        ))}
      </ul>
    ) : null;

  const typed = Boolean(name.trim() || email.trim());
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (picked) onAdd(picked);
      }}
      className="mx-5 mt-4 grid gap-2 rounded-2xl border border-cocoa-700/10 bg-bone-50 p-3 sm:mx-6 sm:grid-cols-[1fr_1fr_auto]"
    >
      <div className="relative">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onFocus={() => setFocus("name")}
          onBlur={() => window.setTimeout(() => setFocus((f) => (f === "name" ? null : f)), 150)}
          required
          maxLength={120}
          autoComplete="off"
          placeholder="Full name"
          aria-label="Full name"
          className="w-full rounded-xl border border-cocoa-700/15 bg-white px-3 py-2 text-sm outline-none focus:border-maroon-700"
        />
        {list("name")}
      </div>
      <div className="relative">
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onFocus={() => setFocus("email")}
          onBlur={() => window.setTimeout(() => setFocus((f) => (f === "email" ? null : f)), 150)}
          required
          maxLength={200}
          autoComplete="off"
          placeholder="Registered email"
          aria-label="Registered email"
          className="w-full rounded-xl border border-cocoa-700/15 bg-white px-3 py-2 text-sm outline-none focus:border-maroon-700"
        />
        {list("email")}
      </div>
      <button
        type="submit"
        disabled={busy || !picked}
        className="rounded-xl bg-maroon-800 px-4 py-2 text-xs font-medium text-cream-50 transition hover:bg-maroon-700 disabled:opacity-40"
      >
        {busy ? "Adding…" : "Add"}
      </button>
      <p className={cn("text-[0.7rem] sm:col-span-3", typed && !picked ? "text-maroon-800" : "text-ink-400")}>
        {picked
          ? `${picked.name} is a registered user — they open the project's courses with ${picked.email}.`
          : typed
            ? "Only registered users can be added. Pick the person from the suggestions — if they aren't there, they need to sign up first."
            : "Search the registered users by name or email; picking one fills in both."}
      </p>
    </form>
  );
}

/** "Are you sure?" before someone is taken off the roster. */
function ConfirmRemove({
  row,
  busy,
  onCancel,
  onConfirm,
}: {
  row: RosterRow;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="absolute inset-0 z-30 grid place-items-center bg-cocoa-900/30 p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onCancel()}
    >
      <motion.div
        role="alertdialog"
        aria-modal="true"
        aria-label="Remove participant"
        initial={{ opacity: 0, y: 8, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        className="w-full max-w-sm rounded-2xl bg-cream-50 p-5 shadow-2xl max-h-[calc(100dvh-2rem)] overflow-y-auto"
      >
        <h3 className="font-display text-lg text-ink-900">Remove this participant?</h3>
        <p className="mt-1.5 text-sm text-ink-700">
          Are you sure you want to remove <span className="font-semibold">{row.name}</span> ({row.email})
          from this project? They lose access to its courses.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="btn-ghost px-4 py-2 text-sm">
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="rounded-full bg-maroon-800 px-4 py-2 text-sm font-semibold text-cream-50 transition hover:bg-maroon-700 disabled:opacity-50"
          >
            {busy ? "Removing…" : "Remove"}
          </button>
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
      <div className="hidden grid-cols-[minmax(0,1.1fr)_minmax(0,1.3fr)_9rem_3rem] gap-3 bg-bone-50 px-4 py-3 text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-ink-400 sm:grid">
        <span>Participant name</span>
        <span>Registered email</span>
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
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-maroon-50 text-[0.72rem] font-semibold text-maroon-800">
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
                    "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[0.72rem] font-semibold",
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
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-maroon-50 text-[0.72rem] font-semibold text-maroon-800">
                    {initials(r.name)}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-ink-900">{r.name}</span>
                    <span className="block truncate text-xs text-ink-400">{r.email}</span>
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block font-display text-xl tabular-nums text-ink-900">{r.overall ?? 0}%</span>
                  <span className="block text-[0.7rem] uppercase tracking-[0.08em] text-ink-400">overall</span>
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
