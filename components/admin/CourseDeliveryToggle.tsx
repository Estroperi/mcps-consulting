"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

/**
 * Asynchronous or synchronous, on a course's own page (the team's paper,
 * 13 October 2026). Asynchronous courses are self-paced and open as soon
 * as a company's team has them; synchronous ones are used in a session and
 * open with the code the consultant gives out that day. Changeable after
 * publishing — it decides how the course opens, not what is in it.
 */
export function CourseDeliveryToggle({
  courseId,
  delivery,
}: {
  courseId: string;
  delivery: "async" | "sync";
}) {
  const router = useRouter();
  const [value, setValue] = React.useState(delivery);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function pick(next: "async" | "sync") {
    if (next === value || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/courses/${encodeURIComponent(courseId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delivery", delivery: next }),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string };
      if (!res.ok || !j.ok) {
        setError(j.message ?? "Couldn't change it. Try again.");
        return;
      }
      setValue(next);
      router.refresh();
    } catch {
      setError("Network error.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl bg-cream-50/10 p-3 ring-1 ring-cream-50/20">
      <p className="text-[0.6rem] font-semibold uppercase tracking-[0.18em] text-cream-100/80">Delivery</p>
      <div role="radiogroup" className="mt-2 inline-flex rounded-full bg-cream-50/15 p-1">
        {(
          [
            ["async", "Asynchronous"],
            ["sync", "Synchronous"],
          ] as const
        ).map(([v, label]) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={value === v}
            disabled={busy}
            onClick={() => pick(v)}
            className={cn(
              "rounded-full px-3.5 py-1.5 text-xs font-semibold transition disabled:opacity-60",
              value === v ? "bg-cream-50 text-maroon-800" : "text-cream-50 hover:bg-cream-50/10",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs text-cream-100/80">
        {value === "sync"
          ? "Used in a session: it opens for an employee once they type that day's session code, which is also their attendance."
          : "Self-paced: it opens any time for the teams it is shared with."}
      </p>
      {error ? <p className="mt-1 text-xs font-medium text-gold-400">{error}</p> : null}
    </div>
  );
}
