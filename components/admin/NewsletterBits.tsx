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

/**
 * One reader's comment: their initials, their name, and what they said.
 *
 * No bubble behind it. The white box drew a hard-edged column down the
 * page around one line of text, which read as a field in a form rather
 * than as somebody talking — the client asked for the name and the
 * reply on the page itself, with nothing behind them.
 */
export function CommentBubble({ c }: { c: NewsletterComment }) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-bone-100 font-display text-[0.7rem] text-cocoa-700">
        {initials(c.author_name)}
      </span>
      <div className="min-w-0 pt-0.5">
        <p className="text-xs font-semibold text-ink-900">
          {c.author_name}
          <span className="ml-2 font-normal text-[0.65rem] text-ink-400">
            {ago(c.created_at)}
          </span>
        </p>
        <p className="mt-0.5 whitespace-pre-wrap text-sm text-ink-700">{c.body}</p>
      </div>
    </div>
  );
}
