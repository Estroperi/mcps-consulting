"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { IconBriefcase, IconPlus } from "@/components/icons/Icon";

/**
 * The company on a customer's profile — the one detail they can add or
 * change there (the client's list of 7 October 2026). Name and email stay
 * as registered.
 */
export function CompanyField({ initial }: { initial: string | null }) {
  const router = useRouter();
  const [value, setValue] = React.useState(initial ?? "");
  const [saved, setSaved] = React.useState(initial ?? "");
  const [editing, setEditing] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const input = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (editing) input.current?.focus();
  }, [editing]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/account/company", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ organization: value.trim() }),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !j.ok) {
        setError(j.error ?? "Couldn't save that. Try again.");
        return;
      }
      setSaved(value.trim());
      setEditing(false);
      router.refresh();
    } catch {
      setError("Network error — check your connection.");
    } finally {
      setBusy(false);
    }
  }

  if (editing) {
    return (
      <form onSubmit={save} className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor="company-name">
          Company name
        </label>
        <input
          id="company-name"
          ref={input}
          value={value}
          maxLength={160}
          autoComplete="organization"
          placeholder="Company name"
          onChange={(e) => setValue(e.target.value)}
          className="w-56 max-w-full rounded-full border border-cocoa-700/15 bg-white px-3.5 py-1.5 text-sm text-ink-900 outline-none transition focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10"
        />
        <button
          type="submit"
          disabled={busy}
          className="rounded-full bg-maroon-800 px-3.5 py-1.5 text-xs font-semibold text-cream-50 transition hover:bg-maroon-700 disabled:opacity-60"
        >
          {busy ? "Saving…" : "Save"}
        </button>
        <button
          type="button"
          onClick={() => {
            setValue(saved);
            setEditing(false);
            setError(null);
          }}
          className="rounded-full px-3 py-1.5 text-xs font-medium text-ink-400 hover:text-ink-900"
        >
          Cancel
        </button>
        {error ? (
          <p role="alert" className="w-full text-xs font-medium text-maroon-800">
            {error}
          </p>
        ) : null}
      </form>
    );
  }

  if (!saved) {
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-maroon-700/35 px-3 py-1 text-xs font-semibold text-maroon-800 transition hover:border-maroon-700 hover:bg-maroon-50"
      >
        <IconPlus className="h-3.5 w-3.5" /> Add your company
      </button>
    );
  }

  return (
    <span className="inline-flex items-center gap-2 text-sm text-ink-900">
      <IconBriefcase className="h-4 w-4 text-maroon-800" />
      {saved}
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="text-xs font-semibold text-maroon-800 underline-grow"
      >
        Edit
      </button>
    </span>
  );
}
