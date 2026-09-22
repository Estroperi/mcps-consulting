import type { NewsletterComment } from "@/lib/db/store";
import { formatDate } from "@/lib/utils";

/** Shared by the admin's Newsletter feed and a post's full view. */

export function initials(s: string): string {
  return (
    s
      .split(/[\s.@_-]+/)
      .map((p) => p[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || "?"
  );
}

export function ago(iso: string): string {
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d}d`;
  return formatDate(iso);
}

/** One reader's comment, as a speech bubble with their initials. */
export function CommentBubble({ c }: { c: NewsletterComment }) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-bone-100 font-display text-[0.7rem] text-cocoa-700">
        {initials(c.author_name)}
      </span>
      <div className="min-w-0">
        <div className="rounded-2xl bg-white px-3.5 py-2 ring-1 ring-cocoa-700/8">
          <p className="text-xs font-semibold text-ink-900">{c.author_name}</p>
          <p className="mt-0.5 whitespace-pre-wrap text-sm text-ink-700">{c.body}</p>
        </div>
        <p className="mt-1 pl-3.5 text-[0.65rem] text-ink-400">{ago(c.created_at)}</p>
      </div>
    </div>
  );
}
