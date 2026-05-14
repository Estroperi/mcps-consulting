"use client";

import * as React from "react";
import Link from "next/link";
import { Reveal } from "@/components/ui/Reveal";
import { ImagePicker } from "@/components/ui/ImagePicker";
import {
  IconChevronLeft,
  IconSparkle,
  IconArrowRight,
  IconCheck,
  IconMail,
} from "@/components/icons/Icon";
import { motion, AnimatePresence } from "framer-motion";

const categories = [
  "Field Notes",
  "Coaching",
  "Leadership",
  "Culture",
  "Wellbeing",
  "Announcements",
] as const;

export default function NewNewsletterPage() {
  const [title, setTitle] = React.useState("");
  const [excerpt, setExcerpt] = React.useState("");
  const [body, setBody] = React.useState("");
  const [category, setCategory] = React.useState<(typeof categories)[number]>("Field Notes");
  const [cover, setCover] = React.useState<File | null>(null);
  const [state, setState] = React.useState<"idle" | "saving" | "ok" | "err">("idle");
  const [error, setError] = React.useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setState("saving");
    setError(null);
    try {
      const res = await fetch("/api/admin/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, excerpt, body, category }),
      });
      const j = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !j.ok) {
        setState("err");
        setError(j.error ?? "Could not save the draft.");
        return;
      }
      setState("ok");
    } catch {
      setState("err");
      setError("Network error.");
    }
  }

  return (
    <>
      <Reveal>
        <Link
          href="/admin"
          className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.22em] text-maroon-800 transition hover:text-maroon-700"
        >
          <IconChevronLeft className="h-4 w-4" />
          Back to overview
        </Link>

        <div className="mt-6 flex items-end justify-between gap-4">
          <div>
            <p className="font-script text-3xl text-maroon-700/80 -rotate-2">
              compose a,
            </p>
            <h1 className="mt-1 font-display text-display-md text-ink-900">
              New <span className="accent-ital gradient-text">newsletter</span>.
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-ink-400">
              Drafts post to the <code>posts</code> feed and email to subscribers
              once the Supabase migration ships. For now, the composer saves
              locally so the editorial flow is testable.
            </p>
          </div>
          <span className="hidden md:inline-flex items-center gap-1.5 rounded-full bg-maroon-50 px-3 py-1.5 text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-maroon-800">
            <IconSparkle className="h-3 w-3" /> Draft
          </span>
        </div>
      </Reveal>

      <Reveal>
        <div className="mt-8 card p-6 md:p-10">
          <AnimatePresence mode="wait">
            {state === "ok" ? (
              <motion.div
                key="ok"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-center py-10"
              >
                <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-maroon-800 text-cream-50">
                  <IconCheck className="h-7 w-7" />
                </div>
                <h2 className="mt-5 font-display text-2xl text-ink-900">Draft saved.</h2>
                <p className="mt-2 text-ink-400">
                  Your draft is queued. Once Supabase is wired up, this will
                  publish to the public feed and email subscribers in one step.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setTitle("");
                    setExcerpt("");
                    setBody("");
                    setCover(null);
                    setState("idle");
                  }}
                  className="btn-ghost mt-6"
                >
                  Compose another
                </button>
              </motion.div>
            ) : (
              <motion.form
                key="form"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onSubmit={onSubmit}
                className="space-y-6"
              >
                <Field label="Headline" value={title} onChange={setTitle} required placeholder="A working title…" />
                <Field
                  label="Excerpt"
                  value={excerpt}
                  onChange={setExcerpt}
                  multiline
                  rows={2}
                  required
                  placeholder="One sentence subscribers will see in their inbox."
                />

                <div>
                  <span className="block text-xs font-semibold uppercase tracking-[0.18em] text-ink-400">
                    Category
                  </span>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {categories.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setCategory(c)}
                        className={`rounded-full border px-4 py-1.5 text-sm transition ${
                          category === c
                            ? "border-maroon-800 bg-maroon-800 text-cream-50"
                            : "border-ink-900/10 hover:border-maroon-700/40"
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </div>

                <Field
                  label="Body"
                  value={body}
                  onChange={setBody}
                  multiline
                  rows={10}
                  required
                  placeholder="Write your post. One paragraph per double newline."
                />

                <ImagePicker
                  label="Cover image"
                  hint="Appears at the top of the post and in the email. PNG or JPG, up to 5 MB."
                  onChange={setCover}
                />

                {error ? (
                  <p className="text-xs text-maroon-800">{error}</p>
                ) : null}
                <div className="flex items-center justify-between border-t border-cocoa-700/10 pt-5">
                  <p className="inline-flex items-center gap-2 text-xs text-ink-400">
                    <IconMail className="h-4 w-4" />
                    {cover
                      ? `Cover staged · ${cover.name}`
                      : "Will email all current subscribers on publish."}
                  </p>
                  <button
                    type="submit"
                    disabled={state === "saving"}
                    className="btn-primary"
                  >
                    {state === "saving" ? "Saving…" : "Save draft"}
                    <IconArrowRight />
                  </button>
                </div>
              </motion.form>
            )}
          </AnimatePresence>
        </div>
      </Reveal>
    </>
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
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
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
