"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { IconArrowRight, IconCheck, IconClose } from "@/components/icons/Icon";
import { suggestTags } from "@/lib/newsletter-tags";

const categories = [
  "Field Notes",
  "Coaching",
  "Leadership",
  "Culture",
  "Wellbeing",
  "Announcements",
] as const;

type Props = {
  /** Tags already used on other posts, offered back when this one fits. */
  knownTags: string[];
  /**
   * "prompt": the Newsletter page's "What's today's newsletter, Coach?"
   * box, which opens into the form in place. "page": the form on its own,
   * for /admin/newsletter/new.
   */
  mode?: "prompt" | "page";
};

/**
 * Writing a newsletter post, from one component, wherever it's started.
 *
 * On the Newsletter page it begins as a single line — the box a reader
 * recognises from any feed — and becomes the full form when clicked. The
 * cursor is the text I-beam over it because that is what it is: the place
 * the post gets written.
 */
export function NewsletterComposer({ knownTags, mode = "page" }: Props) {
  const router = useRouter();
  const [open, setOpen] = React.useState(mode === "page");
  const [title, setTitle] = React.useState("");
  const [excerpt, setExcerpt] = React.useState("");
  const [body, setBody] = React.useState("");
  const [category, setCategory] = React.useState<(typeof categories)[number]>("Field Notes");
  const [tags, setTags] = React.useState<string[]>([]);
  const [state, setState] = React.useState<"idle" | "saving" | "ok" | "err">("idle");
  const [error, setError] = React.useState<string | null>(null);
  const [posted, setPosted] = React.useState<{ slug: string; title: string } | null>(null);
  const headline = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (open && mode === "prompt") headline.current?.focus();
  }, [open, mode]);

  function reset() {
    setTitle("");
    setExcerpt("");
    setBody("");
    setCategory("Field Notes");
    setTags([]);
    setError(null);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setState("saving");
    setError(null);
    try {
      const res = await fetch("/api/admin/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, excerpt, body, category, tags }),
      });
      const j = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        post?: { slug: string; title: string };
      };
      if (!res.ok || !j.ok) {
        setState("err");
        setError(j.error === "missing_fields" ? "Fill in the headline, the excerpt and the body." : "Could not post it. Try again.");
        return;
      }
      setPosted(j.post ?? { slug: "", title });
      reset();
      setState("ok");
      if (mode === "prompt") setOpen(false);
      router.refresh();
    } catch {
      setState("err");
      setError("Network error.");
    }
  }

  // ── The one-line prompt ────────────────────────────────────────────────
  if (!open) {
    return (
      <div>
        <div
          role="button"
          tabIndex={0}
          onClick={() => {
            setPosted(null);
            setState("idle");
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setOpen(true);
            }
          }}
          aria-label="Write a newsletter post"
          className="card flex cursor-text items-center gap-3 p-4 transition hover:shadow-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-maroon-700"
        >
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-brand font-display text-sm text-cream-50">
            TS
          </span>
          <span className="flex-1 cursor-text rounded-full bg-bone-100 px-5 py-3 text-sm text-ink-400">
            Write a post
          </span>
        </div>
        {posted ? <PostedNote posted={posted} /> : null}
      </div>
    );
  }

  // ── The form ───────────────────────────────────────────────────────────
  const suggested = suggestTags({ title, excerpt, body }, knownTags, tags);

  return (
    <div className="card p-6 md:p-8">
      <AnimatePresence mode="wait">
        {state === "ok" && mode === "page" ? (
          <motion.div
            key="ok"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="py-10 text-center"
          >
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-maroon-800 text-cream-50">
              <IconCheck className="h-7 w-7" />
            </div>
            <h2 className="mt-5 font-display text-2xl text-ink-900">Posted.</h2>
            <Link href="/admin/newsletter" className="btn-primary mt-6">
              See it on the Newsletter page
              <IconArrowRight />
            </Link>
            <button type="button" onClick={() => setState("idle")} className="btn-ghost ml-2 mt-6">
              Compose another
            </button>
          </motion.div>
        ) : (
          <motion.form
            key="form"
            initial={{ opacity: 0, y: mode === "prompt" ? -6 : 0 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            onSubmit={onSubmit}
            className="space-y-6"
          >
            {mode === "prompt" ? (
              <div className="flex items-center justify-between gap-3">
                <p className="font-display text-xl text-ink-900">New post</p>
                <button
                  type="button"
                  onClick={() => {
                    reset();
                    setState("idle");
                    setOpen(false);
                  }}
                  aria-label="Close without posting"
                  className="grid h-9 w-9 place-items-center rounded-full text-ink-400 transition hover:bg-bone-100 hover:text-ink-900"
                >
                  <IconClose className="h-4 w-4" />
                </button>
              </div>
            ) : null}

            <Field label="Title" value={title} onChange={setTitle} required inputRef={headline} />
            <Field
              label="Summary"
              value={excerpt}
              onChange={setExcerpt}
              multiline
              rows={2}
              required
            />

            <Field
              label="Content"
              value={body}
              onChange={setBody}
              multiline
              rows={10}
              required
            />

            <div className="grid gap-6 sm:grid-cols-2">
              <SelectField
                label="Category"
                value={category}
                onChange={(v) => setCategory(v as (typeof categories)[number])}
                options={[...categories]}
              />
              <TopicTags tags={tags} setTags={setTags} options={[...new Set([...suggested, ...knownTags])]} />
            </div>

            {error ? <p className="text-xs text-maroon-800">{error}</p> : null}
            <div className="flex justify-end border-t border-cocoa-700/10 pt-5">
              <button type="submit" disabled={state === "saving"} className="btn-primary">
                {state === "saving" ? "Posting…" : "Post"}
                <IconArrowRight />
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}

function PostedNote({ posted }: { posted: { slug: string; title: string } }) {
  return (
    <motion.p
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      className="mt-3 inline-flex items-center gap-2 rounded-full bg-maroon-50 px-4 py-2 text-xs text-maroon-800"
    >
      <IconCheck className="h-3.5 w-3.5" />
      Posted &ldquo;{posted.title}&rdquo; — it&rsquo;s live on the customer&rsquo;s newsletter.
      {posted.slug ? (
        <Link href={`/admin/newsletter/${posted.slug}`} className="font-semibold underline">
          Open it
        </Link>
      ) : null}
    </motion.p>
  );
}

const NEW_TAG = "__new__";
const selectCls =
  "mt-1.5 w-full rounded-2xl border border-ink-900/10 bg-white px-4 py-3 text-sm text-ink-900 outline-none transition focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10";

function SelectField({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: string[];
}) {
  const id = React.useId();
  return (
    <label htmlFor={id} className="block">
      <span className="block text-xs font-semibold uppercase tracking-[0.1em] text-ink-400">{label}</span>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={selectCls}>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
}

/**
 * Topic Tags from a dropdown (Sya, 8 December 2026): the tags already in
 * use and the ones the post suggests, plus "New tag…" for one not listed.
 * A picked tag's × takes it off.
 */
function TopicTags({
  tags,
  setTags,
  options,
}: {
  tags: string[];
  setTags: (t: string[]) => void;
  options: string[];
}) {
  const [typing, setTyping] = React.useState(false);
  const [draft, setDraft] = React.useState("");
  const id = React.useId();
  const left = options.filter((o) => !tags.includes(o)).sort();

  function add(raw: string) {
    const tag = raw.replace(/^#+/, "").replace(/\s+/g, " ").trim().toLowerCase().slice(0, 40);
    if (!tag || tags.includes(tag) || tags.length >= 10) return;
    setTags([...tags, tag]);
  }

  return (
    <div>
      <label htmlFor={id} className="block text-xs font-semibold uppercase tracking-[0.1em] text-ink-400">
        Topic Tags
      </label>
      {typing ? (
        <input
          id={id}
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add(draft);
              setDraft("");
              setTyping(false);
            } else if (e.key === "Escape") {
              setDraft("");
              setTyping(false);
            }
          }}
          onBlur={() => {
            add(draft);
            setDraft("");
            setTyping(false);
          }}
          className={selectCls}
        />
      ) : (
        <select
          id={id}
          value=""
          disabled={tags.length >= 10}
          onChange={(e) => {
            if (e.target.value === NEW_TAG) setTyping(true);
            else add(e.target.value);
          }}
          className={selectCls}
        >
          <option value="" disabled>
            Add a tag
          </option>
          {left.map((t) => (
            <option key={t} value={t}>
              #{t}
            </option>
          ))}
          <option value={NEW_TAG}>New tag…</option>
        </select>
      )}
      {tags.length > 0 ? (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {tags.map((t) => (
            <span key={t} className="inline-flex items-center gap-1 rounded-full bg-cream-100 py-1 pl-3 pr-1.5 text-xs text-ink-700">
              #{t}
              <button
                type="button"
                onClick={() => setTags(tags.filter((x) => x !== t))}
                aria-label={`Remove #${t}`}
                className="grid h-4 w-4 place-items-center rounded-full text-ink-400 transition hover:bg-bone-100 hover:text-ink-900"
              >
                <IconClose className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  multiline,
  rows = 4,
  required,
  placeholder,
  inputRef,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  multiline?: boolean;
  rows?: number;
  required?: boolean;
  placeholder?: string;
  inputRef?: React.Ref<HTMLInputElement>;
}) {
  const id = React.useId();
  const cls =
    "mt-1.5 w-full rounded-2xl border border-ink-900/10 bg-white px-4 py-3 text-sm text-ink-900 outline-none transition focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10";
  return (
    <label htmlFor={id} className="block">
      <span className="block text-xs font-semibold uppercase tracking-[0.1em] text-ink-400">{label}</span>
      {multiline ? (
        <textarea
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={rows}
          required={required}
          placeholder={placeholder}
          className={cls}
        />
      ) : (
        <input
          id={id}
          ref={inputRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required={required}
          placeholder={placeholder}
          className={cls}
        />
      )}
    </label>
  );
}
