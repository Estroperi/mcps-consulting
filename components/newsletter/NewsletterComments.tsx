"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import type { NewsletterComment } from "@/lib/db/store";
import {
  IconChat,
  IconArrowRight,
  IconCheck,
} from "@/components/icons/Icon";
import { formatDate } from "@/lib/utils";

interface Props {
  postSlug: string;
}

type SessionUser = {
  id: string;
  email: string;
  name?: string;
};

/**
 * Privacy-aware display name for a comment author.
 * "Marcia Reyes" → "M***** R."
 * "JuanS"        → "J**** ."
 */
function maskName(raw: string): string {
  const parts = raw.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Anonymous";
  const first = parts[0]!;
  const last = parts.length > 1 ? parts[parts.length - 1]! : "";
  const firstMasked =
    first[0]!.toUpperCase() + "*".repeat(Math.max(first.length - 1, 1));
  const lastInitial = last ? `${last[0]!.toUpperCase()}.` : ".";
  return `${firstMasked} ${lastInitial}`;
}

export function NewsletterComments({ postSlug }: Props) {
  const pathname = usePathname();
  const [comments, setComments] = React.useState<NewsletterComment[]>([]);
  const [loaded, setLoaded] = React.useState(false);
  const [user, setUser] = React.useState<SessionUser | null>(null);
  const [userLoaded, setUserLoaded] = React.useState(false);
  const [body, setBody] = React.useState("");
  const [state, setState] = React.useState<"idle" | "posting" | "ok" | "err">("idle");
  const [error, setError] = React.useState<string | null>(null);

  // Load comments + identity in parallel
  React.useEffect(() => {
    let cancelled = false;
    fetch(`/api/newsletter/comments?slug=${encodeURIComponent(postSlug)}`, {
      cache: "no-store",
    })
      .then((r) => r.json())
      .then((j) => {
        if (cancelled) return;
        if (j?.ok) setComments(j.comments as NewsletterComment[]);
        setLoaded(true);
      })
      .catch(() => !cancelled && setLoaded(true));

    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (cancelled) return;
        setUser((j?.user as SessionUser | null) ?? null);
        setUserLoaded(true);
      })
      .catch(() => {
        if (cancelled) return;
        setUserLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [postSlug]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setState("posting");
    setError(null);
    try {
      const res = await fetch("/api/newsletter/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          post_slug: postSlug,
          author_name: user.name ?? user.email.split("@")[0],
          author_email: user.email,
          body,
        }),
      });
      const j = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        comment?: NewsletterComment;
        error?: string;
      };
      if (!res.ok || !j.ok || !j.comment) {
        setState("err");
        setError(
          j.error === "missing_fields"
            ? "Please write something before posting."
            : j.error === "too_long"
            ? "Comment is too long (max 2000 chars)."
            : "Could not post your comment.",
        );
        return;
      }
      setComments((prev) => [...prev, j.comment!]);
      setBody("");
      setState("ok");
      setTimeout(() => setState("idle"), 1800);
    } catch {
      setState("err");
      setError("Network error.");
    }
  }

  const nextParam = pathname ? `?next=${encodeURIComponent(pathname)}` : "";

  return (
    <section className="container-x py-20">
      <div className="mx-auto max-w-5xl">
        <header className="mb-8 flex items-end justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-2 text-[0.65rem] font-semibold uppercase tracking-[0.22em] text-maroon-800">
              <IconChat className="h-3.5 w-3.5" />
              Conversation
            </p>
            <h2 className="mt-1 font-display text-display-md text-ink-900">
              {comments.length} {comments.length === 1 ? "reply" : "replies"}
            </h2>
          </div>
        </header>

        {loaded ? (
          <ul className="space-y-3">
            {comments.map((c) => (
              <li key={c.id}>
                <article className="flex flex-col gap-2 rounded-2xl border border-ink-900/8 bg-bone-50 px-6 py-5 md:flex-row md:items-center md:gap-6 md:px-8 md:py-6">
                  <div className="md:w-48 md:shrink-0">
                    <p className="font-display text-lg text-ink-900">
                      {maskName(c.author_name)}
                    </p>
                    <p className="text-[0.65rem] uppercase tracking-[0.22em] text-ink-400">
                      {formatDate(c.created_at)}
                    </p>
                  </div>
                  <p className="text-base leading-relaxed text-ink-900/85 md:flex-1">
                    {c.body}
                  </p>
                </article>
              </li>
            ))}
            {comments.length === 0 ? (
              <li className="rounded-3xl border border-dashed border-cocoa-700/20 bg-bone-50/60 p-10 text-center text-sm text-ink-400">
                No replies yet — be the first to leave one.
              </li>
            ) : null}
          </ul>
        ) : (
          <p className="text-sm text-ink-400">Loading replies…</p>
        )}

        {/* Reply form — only signed-in users can reply. */}
        {!userLoaded ? null : user ? (
          <form
            onSubmit={onSubmit}
            className="mt-10 rounded-3xl border border-cocoa-700/10 bg-bone-50 p-6 md:p-8"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-display text-xl text-ink-900">Leave a reply</p>
              <p className="text-xs text-ink-400">
                Posting as{" "}
                <span className="font-medium text-ink-900">
                  {maskName(user.name ?? user.email.split("@")[0]!)}
                </span>
              </p>
            </div>
            <p className="mt-1 text-sm text-ink-400">
              Your name is masked for privacy. Email is never shown publicly.
            </p>

            <div className="mt-5">
              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-400">
                  Your reply
                </span>
                <textarea
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  rows={4}
                  required
                  placeholder="Add to the conversation…"
                  className="mt-1.5 w-full rounded-2xl border border-ink-900/10 bg-white px-4 py-3 text-sm text-ink-900 outline-none transition focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10"
                />
              </label>
            </div>

            {error ? <p className="mt-3 text-xs text-maroon-800">{error}</p> : null}

            <AnimatePresence>
              {state === "ok" ? (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="mt-3 inline-flex items-center gap-2 rounded-full bg-maroon-800 px-3 py-1.5 text-xs text-cream-50"
                >
                  <IconCheck className="h-3.5 w-3.5" /> Posted.
                </motion.div>
              ) : null}
            </AnimatePresence>

            <div className="mt-5 flex items-center justify-end">
              <button
                type="submit"
                disabled={state === "posting" || body.trim().length === 0}
                className="btn-primary"
              >
                {state === "posting" ? "Posting…" : "Post reply"}
                <IconArrowRight />
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-10 rounded-3xl border border-dashed border-cocoa-700/20 bg-bone-50/60 p-8 text-center md:p-10">
            <p className="font-display text-xl text-ink-900">
              Sign in to leave a reply.
            </p>
            <p className="mt-1.5 text-sm text-ink-400">
              Only signed-in members can comment — keeps the conversation kind.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <Link href={`/login${nextParam}`} className="btn-ghost">
                Log in
              </Link>
              <Link href={`/register${nextParam}`} className="btn-primary">
                Sign up
              </Link>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
