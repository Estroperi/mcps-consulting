"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Reveal } from "@/components/ui/Reveal";
import { ImagePicker } from "@/components/ui/ImagePicker";
import { DateField } from "@/components/ui/CreamCalendar";
import { manilaHHMM, manilaYmd } from "@/lib/time/manila";
import {
  IconChevronLeft,
  IconArrowRight,
  IconCheck,
  IconCalendar,
} from "@/components/icons/Icon";

/**
 * Post a webinar. Every event is a free webinar, so there is no format or
 * price to pick.
 *
 * This form used to show "Draft saved" after a pause and store nothing.
 * It now posts to /api/admin/events: the event is on /events the moment
 * it saves, open for registration until it starts or fills. The pubmat is
 * shrunk here first (1600 px, JPEG) so a phone photo doesn't travel whole.
 */
export default function NewEventPage() {
  const router = useRouter();
  const [title, setTitle] = React.useState("");
  const [tagline, setTagline] = React.useState("");
  const [description, setDescription] = React.useState("");
  // The cream calendar for the day (client, 11 October 2026: never the
  // browser's own date box) and a time in half hours, 6 AM to 10 PM.
  const [day, setDay] = React.useState("");
  const [time, setTime] = React.useState("19:00");
  const startsAt = day ? `${day}T${time}` : "";
  const [duration, setDuration] = React.useState(75);
  const [location, setLocation] = React.useState("Online · Zoom");
  const [capacity, setCapacity] = React.useState("");
  const [host, setHost] = React.useState("Coach Tina Sioson");
  const [pubmat, setPubmat] = React.useState<File | null>(null);
  const [state, setState] = React.useState<"idle" | "saving" | "ok">("idle");
  const [error, setError] = React.useState<string | null>(null);
  const [posted, setPosted] = React.useState<string | null>(null);

  // The earliest day and time the form offers: now, in Manila. Set after
  // the page loads, so the server's render and the browser's agree.
  const [today, setToday] = React.useState<string | undefined>(undefined);
  const [nowHHMM, setNowHHMM] = React.useState("00:00");
  React.useEffect(() => {
    setToday(manilaYmd());
    setNowHHMM(manilaHHMM(Date.now()));
  }, []);
  const times = TIMES.filter((t) => day !== today || t.value > nowHHMM);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!day) {
      setError("Pick the day the webinar starts.");
      return;
    }
    if (day === today && time <= nowHHMM) {
      setError("That time has already passed today. Pick a later time.");
      return;
    }
    setState("saving");
    setError(null);
    try {
      const cover = pubmat ? await shrink(pubmat) : null;
      const res = await fetch("/api/admin/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          tagline,
          description,
          starts_at: startsAt,
          duration_minutes: duration,
          location,
          capacity: capacity.trim() ? Number(capacity) : null,
          host,
          cover,
        }),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; slug?: string; error?: string };
      if (!res.ok || !j.ok || !j.slug) {
        setState("idle");
        setError(j.error ?? "Couldn't post the event. Try again.");
        return;
      }
      setPosted(j.slug);
      setState("ok");
      router.refresh();
    } catch {
      setState("idle");
      setError("Couldn't read that image, or the connection dropped. Try again.");
    }
  }

  function reset() {
    setTitle("");
    setTagline("");
    setDescription("");
    setDay("");
    setTime("19:00");
    setDuration(75);
    setLocation("Online · Zoom");
    setCapacity("");
    setPubmat(null);
    setError(null);
    setPosted(null);
    setState("idle");
  }

  return (
    <>
      <Reveal>
        <Link
          href="/admin/events"
          className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.1em] text-maroon-800 transition hover:text-maroon-700"
        >
          <IconChevronLeft className="h-4 w-4" />
          Back to events
        </Link>

        <div className="mt-6">
          <h1 className="mt-1 font-display text-display-md text-ink-900">
            New <span className="accent-ital gradient-text">webinar</span>.
          </h1>
        </div>
      </Reveal>

      <Reveal>
        <div className="mt-8 card p-6 md:p-10">
          <AnimatePresence mode="wait">
            {state === "ok" && posted ? (
              <motion.div
                key="ok"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-center py-10"
              >
                <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-maroon-800 text-cream-50">
                  <IconCheck className="h-7 w-7" />
                </div>
                <h2 className="mt-5 font-display text-2xl text-ink-900">Posted.</h2>
                <p className="mt-2 text-ink-400">
                  It&rsquo;s live on the Events page, and customers can register now.
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-2">
                  <Link href={`/admin/events/${posted}`} className="btn-primary">
                    Open it
                    <IconArrowRight />
                  </Link>
                  <button type="button" onClick={reset} className="btn-ghost">
                    Post another
                  </button>
                </div>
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
                  label="Webinar title"
                  value={title}
                  onChange={setTitle}
                  required
                  maxLength={140}
                  placeholder="Rest as Strategy: recovery & high performance"
                />
                <Field
                  label="Tagline"
                  value={tagline}
                  onChange={setTagline}
                  required
                  maxLength={240}
                  placeholder="One sentence on what the event delivers."
                />

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="grid grid-cols-[1fr_auto] gap-3">
                    <div>
                      <span id="ev-day-label" className="text-xs font-semibold uppercase tracking-[0.1em] text-ink-400">
                        Date
                      </span>
                      <DateField
                        id="ev-day"
                        value={day}
                        onChange={setDay}
                        minDay={today}
                        eyebrow="Webinar date"
                        className="mt-1.5 w-full"
                      />
                    </div>
                    <label htmlFor="ev-time" className="block">
                      <span className="text-xs font-semibold uppercase tracking-[0.1em] text-ink-400">
                        Time (Manila)
                      </span>
                      <select
                        id="ev-time"
                        value={time}
                        onChange={(e) => setTime(e.target.value)}
                        className="mt-1.5 w-full rounded-2xl border border-ink-900/10 bg-cream-50 px-4 py-3 text-sm text-ink-900 outline-none transition focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10"
                      >
                        {(times.length ? times : TIMES).map((t) => (
                          <option key={t.value} value={t.value}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <Field
                    label="Duration (minutes)"
                    value={String(duration)}
                    onChange={(v) => setDuration(Number(v) || 0)}
                    type="number"
                    min="15"
                    max="600"
                    required
                  />
                </div>

                <Field
                  label="Location"
                  value={location}
                  onChange={setLocation}
                  required
                  maxLength={160}
                  placeholder="Online · Zoom"
                />

                <Field
                  label="Capacity (blank = unlimited)"
                  value={capacity}
                  onChange={setCapacity}
                  type="number"
                  min="1"
                />

                <Field
                  label="Description"
                  value={description}
                  onChange={setDescription}
                  multiline
                  rows={6}
                  required
                  maxLength={6000}
                  placeholder="Leave a blank line between paragraphs."
                />

                <ImagePicker label="Pubmat (optional)" hint="PNG or JPG" onChange={setPubmat} />

                <Field
                  label="Host"
                  value={host}
                  onChange={setHost}
                  required
                  maxLength={120}
                />

                {error ? (
                  <p role="alert" className="text-sm font-medium text-maroon-800">
                    {error}
                  </p>
                ) : null}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-cocoa-700/10 pt-5">
                  <p className="inline-flex items-center gap-2 text-xs text-ink-400">
                    {pubmat ? (
                      <>
                        <IconCalendar className="h-4 w-4" />
                        {`Pubmat · ${pubmat.name}`}
                      </>
                    ) : null}
                  </p>
                  <button
                    type="submit"
                    disabled={state === "saving"}
                    className="btn-primary"
                  >
                    {state === "saving" ? "Posting…" : "Post event"}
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

/** 6:00 AM to 10:00 PM in half hours, as "HH:MM" with a readable label. */
const TIMES = Array.from({ length: 33 }, (_, i) => {
  const mins = 6 * 60 + i * 30;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  const value = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  const label = `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
  return { value, label };
});

/**
 * A picked image, at most 1600 px on its long side, re-encoded as JPEG.
 * Keeps a pubmat to a few hundred kilobytes however large the original.
 */
async function shrink(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new window.Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("unreadable image"));
      i.src = url;
    });
    const scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no canvas");
    // A transparent PNG would turn black as a JPEG; give it white behind.
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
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
  maxLength,
  min,
  max,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  multiline?: boolean;
  rows?: number;
  required?: boolean;
  placeholder?: string;
  maxLength?: number;
  min?: string;
  max?: string;
}) {
  const id = React.useId();
  const Element = (multiline ? "textarea" : "input") as "input" | "textarea";
  return (
    <label htmlFor={id} className="block">
      <span className="text-xs font-semibold uppercase tracking-[0.1em] text-ink-400">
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
        maxLength={maxLength}
        min={min}
        max={max}
        className="mt-1.5 w-full rounded-2xl border border-ink-900/10 bg-white px-4 py-3 text-sm text-ink-900 outline-none transition focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10"
      />
    </label>
  );
}
