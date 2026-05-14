"use client";

import * as React from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Reveal } from "@/components/ui/Reveal";
import { ImagePicker } from "@/components/ui/ImagePicker";
import {
  IconChevronLeft,
  IconSparkle,
  IconArrowRight,
  IconCheck,
  IconCalendar,
} from "@/components/icons/Icon";

const kinds = ["webinar", "workshop", "training", "panel"] as const;

export default function NewEventPage() {
  const [title, setTitle] = React.useState("");
  const [tagline, setTagline] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [kind, setKind] = React.useState<(typeof kinds)[number]>("webinar");
  const [startsAt, setStartsAt] = React.useState("");
  const [duration, setDuration] = React.useState(75);
  const [location, setLocation] = React.useState("");
  const [capacity, setCapacity] = React.useState("");
  const [price, setPrice] = React.useState(0);
  const [host, setHost] = React.useState("Coach Tina Sioson");
  const [pubmat, setPubmat] = React.useState<File | null>(null);
  const [state, setState] = React.useState<"idle" | "saving" | "ok">("idle");

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setState("saving");
    setTimeout(() => setState("ok"), 600);
  }

  return (
    <>
      <Reveal>
        <Link
          href="/admin/events"
          className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.22em] text-maroon-800 transition hover:text-maroon-700"
        >
          <IconChevronLeft className="h-4 w-4" />
          Back to events
        </Link>

        <div className="mt-6 flex items-end justify-between gap-4">
          <div>
            <p className="font-script text-3xl text-maroon-700/80 -rotate-2">
              compose a,
            </p>
            <h1 className="mt-1 font-display text-display-md text-ink-900">
              New <span className="accent-ital gradient-text">event</span>.
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-ink-400">
              Drafts publish to <code>/events</code> and email subscribers
              once the Supabase migration ships. For now, the composer
              saves locally so the editorial flow is testable.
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
                  Your event draft is queued. Once Supabase is wired up,
                  this will publish to <code>/events</code> and notify
                  subscribers in one step.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setTitle("");
                    setTagline("");
                    setDescription("");
                    setStartsAt("");
                    setLocation("");
                    setCapacity("");
                    setPubmat(null);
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
                <Field
                  label="Event title"
                  value={title}
                  onChange={setTitle}
                  required
                  placeholder="Rest as Strategy: a panel on recovery & high performance"
                />
                <Field
                  label="Tagline"
                  value={tagline}
                  onChange={setTagline}
                  required
                  placeholder="One sentence on what the event delivers."
                />

                <div>
                  <span className="block text-xs font-semibold uppercase tracking-[0.18em] text-ink-400">
                    Format
                  </span>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {kinds.map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setKind(k)}
                        className={`rounded-full border px-4 py-1.5 text-sm capitalize transition ${
                          kind === k
                            ? "border-maroon-800 bg-maroon-800 text-cream-50"
                            : "border-ink-900/10 hover:border-maroon-700/40"
                        }`}
                      >
                        {k}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    label="Starts at"
                    value={startsAt}
                    onChange={setStartsAt}
                    type="datetime-local"
                    required
                  />
                  <Field
                    label="Duration (minutes)"
                    value={String(duration)}
                    onChange={(v) => setDuration(Number(v) || 0)}
                    type="number"
                    required
                  />
                </div>

                <Field
                  label="Location"
                  value={location}
                  onChange={setLocation}
                  required
                  placeholder="Online · YouTube Live  —  or a physical venue"
                />

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    label="Capacity (blank = unlimited)"
                    value={capacity}
                    onChange={setCapacity}
                    type="number"
                  />
                  <Field
                    label="Price (₱, 0 = free)"
                    value={String(price)}
                    onChange={(v) => setPrice(Number(v) || 0)}
                    type="number"
                    required
                  />
                </div>

                <Field
                  label="Description"
                  value={description}
                  onChange={setDescription}
                  multiline
                  rows={6}
                  required
                  placeholder="One paragraph per double newline."
                />

                <ImagePicker
                  label="Pubmat / cover image"
                  hint="The poster registrants will see. PNG or JPG, up to 5 MB."
                  required
                  onChange={setPubmat}
                />

                <Field
                  label="Host"
                  value={host}
                  onChange={setHost}
                  required
                />

                <div className="flex items-center justify-between border-t border-cocoa-700/10 pt-5">
                  <p className="inline-flex items-center gap-2 text-xs text-ink-400">
                    <IconCalendar className="h-4 w-4" />
                    {pubmat
                      ? `Pubmat staged · ${pubmat.name}`
                      : "Subscribers get notified the moment the event publishes."}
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
