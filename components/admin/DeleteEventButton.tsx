"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { IconClose } from "@/components/icons/Icon";

/**
 * Take down an event the admin posted — a mistake, or a test. Offered only
 * on console events, and refused (by the endpoint too) once anyone has
 * registered, since that would take their seat away without telling them.
 */
export function DeleteEventButton({
  slug,
  title,
  registered,
}: {
  slug: string;
  title: string;
  registered: number;
}) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  if (registered > 0) {
    return (
      <p className="max-w-[16rem] text-right text-xs text-ink-400">
        {registered} {registered === 1 ? "person has" : "people have"} registered, so this
        event can&rsquo;t be deleted.
      </p>
    );
  }

  async function remove() {
    if (!window.confirm(`Delete “${title}”? It comes off the Events page right away.`)) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/events/${encodeURIComponent(slug)}`, { method: "DELETE" });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !j.ok) {
        setError(j.error ?? "Couldn't delete it. Try again.");
        setBusy(false);
        return;
      }
      router.push("/admin/events");
      router.refresh();
    } catch {
      setError("Network error — check your connection.");
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1.5">
      <button
        type="button"
        onClick={remove}
        disabled={busy}
        className="inline-flex items-center gap-1.5 rounded-full border border-maroon-800/40 px-4 py-2 text-xs font-medium text-maroon-800 transition hover:border-maroon-800 disabled:opacity-50"
      >
        <IconClose className="h-3.5 w-3.5" />
        {busy ? "Deleting…" : "Delete event"}
      </button>
      {error ? <p className="text-xs text-maroon-800">{error}</p> : null}
    </div>
  );
}
