"use client";

import * as React from "react";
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

const STORAGE_KEY = "mcps:newsletter:author";

export function NewsletterComments({ postSlug }: Props) {
  const [comments, setComments] = React.useState<NewsletterComment[]>([]);
  const [loaded, setLoaded] = React.useState(false);
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [body, setBody] = React.useState("");
  const [state, setState] = React.useState<"idle" | "posting" | "ok" | "err">("idle");
  const [error, setError] = React.useState<string | null>(null);

  // Initial load + remembered author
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

    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const a = JSON.parse(raw) as { name?: string; email?: string };
        if (a.name) setName(a.name);
        if (a.email) setEmail(a.email);
      }
    } catch {
      /* ignore */
    }
    return () => {
      cancelled = true;
    };
  }, [postSlug]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setState("posting");
    setError(null);
    try {
      const res = await fetch("/api/newsletter/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          post_slug: postSlug,
          author_name: name,
          author_email: email || undefined,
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
            ? "Please fill in your name and comment."
            : j.error === "too_long"
            ? "Comment is too long (max 2000 chars)."
            : "Could not post your comment.",
        );
        return;
      }
      setComments((prev) => [...prev, j.comment!]);
      setBody("");
      setState("ok");
      // Remember the author for next time
      try {
        window.localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ name, email }),
        );
      } catch {
        /* ignore */
      }
      setTimeout(() => setState("idle"), 1800);
    } catch {
      setState("err");
      setError("Network error.");
    }
  }

  return (
    <section className="container-x py-20">
      <div className="mx-auto max-w-3xl">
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
          <ul className="space-y-5">
            {comments.map((c) => (
              <li key={c.id}>
                <article className="rounded-3xl border border-ink-900/8 bg-bone-50 p-6">
                  <header className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="font-display text-lg text-ink-900">
                      {c.author_name}
                    </p>
                    <p className="text-[0.65rem] uppercase tracking-[0.22em] text-ink-400">
                      {formatDate(c.created_at)}
                    </p>
                  </header>
                  <p className="mt-3 text-base leading-relaxed text-ink-900/85">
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

        <form
          onSubmit={onSubmit}
          className="mt-10 rounded-3xl border border-cocoa-700/10 bg-bone-50 p-6 md:p-8"
        >
          <p className="font-display text-xl text-ink-900">Leave a reply</p>
          <p className="mt-1 text-sm text-ink-400">
            We moderate lightly. Be kind. Names are public; your email never is.
          </p>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field
              label="Your name"
              value={name}
              onChange={setName}
              required
            />
            <Field
              label="Email (optional, not shown)"
              value={email}
              onChange={setEmail}
              type="email"
            />
          </div>
          <div className="mt-4">
            <Field
              label="Your reply"
              value={body}
              onChange={setBody}
              required
              multiline
              rows={4}
              placeholder="Add to the conversation…"
            />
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
              disabled={state === "posting"}
              className="btn-primary"
            >
              {state === "posting" ? "Posting…" : "Post reply"}
              <IconArrowRight />
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  multiline,
  rows = 4,
  required,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  multiline?: boolean;
  rows?: number;
  required?: boolean;
  placeholder?: string;
}) {
  const id = React.useId();
  const Element = (multiline ? "textarea" : "input") as "input" | "textarea";
  return (
    <label htmlFor={id} className="block">
      <span className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-400">
        {label}
      </span>
      <Element
        id={id}
        type={multiline ? undefined : type}
        value={value}
        onChange={(e) => onChange((e.target as HTMLInputElement).value)}
        rows={multiline ? rows : undefined}
        required={required}
        placeholder={placeholder}
        className="mt-1.5 w-full rounded-2xl border border-ink-900/10 bg-white px-4 py-3 text-sm text-ink-900 outline-none transition focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10"
      />
    </label>
  );
}
