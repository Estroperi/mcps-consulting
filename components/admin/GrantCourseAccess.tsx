"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { IconCheck, IconChevronDown, IconClose, IconSearch, IconUsers } from "@/components/icons/Icon";

export type GrantCompany = {
  id: string;
  title: string;
  organization: string;
  participants: number;
};

/**
 * "Grant access to companies" on a course's admin page (the client's review
 * of 3 October 2026).
 *
 * The admin ticks the companies with an ongoing project — searchable, from
 * the arrow — and presses Sync. The course then shows under each chosen
 * project's Connected Courses, and everyone on those rosters can open it in
 * the Learning Hub. Unticking a company and syncing takes the course away
 * from that project again.
 */
export function GrantCourseAccess({
  courseId,
  companies,
  linked,
}: {
  courseId: string;
  /** Active projects, the only ones that can be granted. */
  companies: GrantCompany[];
  /** The projects the course is connected to now. */
  linked: string[];
}) {
  const router = useRouter();
  const [saved, setSaved] = React.useState<string[]>(linked);
  const [selected, setSelected] = React.useState<string[]>(linked);
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState<{ tone: "ok" | "err"; text: string } | null>(null);

  React.useEffect(() => {
    setSaved(linked);
    setSelected(linked);
  }, [linked]);

  const dirty =
    selected.length !== saved.length || selected.some((id) => !saved.includes(id));
  const byId = new Map(companies.map((c) => [c.id, c]));
  const q = query.trim().toLowerCase();
  const shown = companies.filter(
    (c) => !q || c.title.toLowerCase().includes(q) || c.organization.toLowerCase().includes(q),
  );

  function toggle(id: string) {
    setMessage(null);
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function sync() {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/courses/${encodeURIComponent(courseId)}/access`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadIds: selected }),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !j.ok) {
        setMessage({ tone: "err", text: j.error ?? "Couldn't sync. Try again." });
        return;
      }
      setSaved(selected);
      setOpen(false);
      setMessage({ tone: "ok", text: "Successfully synced and live!" });
      router.refresh();
    } catch {
      setMessage({ tone: "err", text: "Network error — check your connection." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl bg-cream-50 p-4 text-ink-900 shadow-soft">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="inline-flex items-center gap-2 text-[0.65rem] font-bold uppercase tracking-[0.18em] text-maroon-800">
          <IconUsers className="h-4 w-4" />
          Grant access to companies
        </p>
        <span className="rounded-full bg-maroon-50 px-2.5 py-0.5 text-[0.6rem] font-semibold text-maroon-800">
          {selected.length} {selected.length === 1 ? "company" : "companies"} selected
        </span>
      </div>
      <p className="mt-1 text-xs text-ink-400">
        Select client projects. Everyone on their rosters can open this course in the Learning Hub.
      </p>

      {/* The chosen companies, and the arrow that opens the list. */}
      <div className="mt-3 flex items-center gap-2 rounded-xl border border-cocoa-700/15 bg-white px-2.5 py-2">
        <div className="flex min-h-[1.75rem] flex-1 flex-wrap items-center gap-1.5">
          {selected.length === 0 ? (
            <span className="px-1 text-xs text-ink-400">No companies yet</span>
          ) : (
            selected.map((id) => (
              <span
                key={id}
                className="inline-flex items-center gap-1 rounded-full bg-maroon-50 py-0.5 pl-2.5 pr-1 text-xs font-medium text-maroon-800"
              >
                {byId.get(id)?.title ?? id}
                <button
                  type="button"
                  onClick={() => toggle(id)}
                  aria-label={`Remove ${byId.get(id)?.title ?? "company"}`}
                  className="grid h-4 w-4 place-items-center rounded-full transition hover:bg-maroon-100"
                >
                  <IconClose className="h-3 w-3" />
                </button>
              </span>
            ))
          )}
        </div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label={open ? "Close the company list" : "Choose companies"}
          className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-ink-400 transition hover:bg-bone-100 hover:text-ink-900"
        >
          <IconChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} />
        </button>
      </div>

      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden"
          >
            <div className="mt-2 rounded-xl border border-cocoa-700/10 bg-white">
              <label className="flex items-center gap-2 border-b border-cocoa-700/10 px-3 py-2">
                <IconSearch className="h-4 w-4 text-ink-400" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search company name…"
                  className="w-full bg-transparent text-sm outline-none placeholder:text-ink-400"
                />
              </label>
              <ul className="max-h-56 overflow-y-auto py-1">
                {companies.length === 0 ? (
                  <li className="px-3 py-3 text-xs text-ink-400">
                    No ongoing projects yet. A company appears here once its project is active.
                  </li>
                ) : shown.length === 0 ? (
                  <li className="px-3 py-3 text-xs text-ink-400">No company matches “{query}”.</li>
                ) : (
                  shown.map((c) => {
                    const on = selected.includes(c.id);
                    const wasLinked = saved.includes(c.id);
                    return (
                      <li key={c.id}>
                        <label className="flex cursor-pointer items-center gap-3 px-3 py-2 transition hover:bg-bone-100/60">
                          <input
                            type="checkbox"
                            checked={on}
                            onChange={() => toggle(c.id)}
                            className="h-4 w-4 accent-maroon-800"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium text-ink-900">{c.title}</span>
                            <span className="block truncate text-[0.7rem] text-ink-400">
                              {c.organization ? `${c.organization} · ` : ""}
                              {c.participants} {c.participants === 1 ? "participant" : "participants"}
                            </span>
                          </span>
                          <span
                            className={cn(
                              "shrink-0 rounded-full px-2 py-0.5 text-[0.6rem] font-semibold",
                              wasLinked ? "bg-emerald-100 text-emerald-900" : "bg-bone-100 text-ink-400",
                            )}
                          >
                            {wasLinked ? "Project linked" : "Available"}
                          </span>
                        </label>
                      </li>
                    );
                  })
                )}
              </ul>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p
          role={message?.tone === "err" ? "alert" : undefined}
          className={cn(
            "inline-flex items-center gap-1.5 text-xs",
            message?.tone === "err" ? "text-maroon-800" : "text-ink-400",
          )}
        >
          {message?.tone === "ok" ? (
            <>
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              {message.text}
            </>
          ) : message ? (
            message.text
          ) : dirty ? (
            "Unsaved changes — sync to apply them."
          ) : saved.length > 0 ? (
            <>
              <IconCheck className="h-3.5 w-3.5 text-emerald-600" />
              Synced
            </>
          ) : (
            "Not shared with any company yet."
          )}
        </p>
        <button
          type="button"
          onClick={sync}
          disabled={busy || !dirty}
          className="inline-flex items-center gap-1.5 rounded-full bg-maroon-800 px-4 py-2 text-xs font-medium text-cream-50 shadow-soft transition hover:bg-maroon-700 disabled:opacity-50"
        >
          {busy ? "Syncing…" : "Sync access & update project"}
        </button>
      </div>
    </div>
  );
}
