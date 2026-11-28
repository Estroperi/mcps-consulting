"use client";

import * as React from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { quickPrompts } from "@/lib/clairea/knowledge";
import {
  IconChat,
  IconClose,
  IconSend,
  IconSparkle,
  IconArrowUpRight,
  IconBookOpen,
  IconStar,
} from "@/components/icons/Icon";
import { cn } from "@/lib/utils";

/**
 * Floating Clairéa chat widget. Lives once at the root layout.
 * All replies go through `/api/clairea` so the LLM upgrade is a single
 * server-side change (see route handler).
 */

type Recommendation = {
  kind: "course" | "post" | "page";
  title: string;
  href: string;
  sub?: string;
  badge?: string;
};

type Message =
  | { id: string; role: "user"; text: string }
  | {
      id: string;
      role: "clairea";
      text: string;
      followups?: string[];
      cta?: { label: string; href: string };
      recommendations?: Recommendation[];
      /** Clairéa ran out of answer — offer to hand this to a person. */
      escalate?: boolean;
      /** Set once the visitor accepts the offer. */
      escalationAccepted?: boolean;
    };

/**
 * Where the conversation is parked on the way to the contact form.
 *
 * sessionStorage rather than a query string: a transcript is far too big
 * for a URL, and putting someone's question in the address bar means it
 * lands in browser history and any analytics that log paths.
 */
export const ESCALATION_KEY = "clairea:escalation";

export type StoredEscalation = {
  question: string;
  reply: string;
  transcript: Array<{ role: "user" | "clairea"; text: string }>;
};

const seed: Message[] = [
  {
    id: "welcome",
    role: "clairea",
    text:
      "Hi, I'm Clairéa — your guide to MCPS. Ask me about services, courses, booking, or anything else. I'll help you find your way.",
    followups: quickPrompts,
  },
];

export function ClaireaWidget() {
  const [open, setOpen] = React.useState(false);
  const [messages, setMessages] = React.useState<Message[]>(seed);
  const [input, setInput] = React.useState("");
  const [thinking, setThinking] = React.useState(false);
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const abortRef = React.useRef<AbortController | null>(null);

  React.useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, thinking]);

  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;

    const userMsg: Message = {
      id: crypto.randomUUID(),
      role: "user",
      text: trimmed,
    };
    setMessages((m) => [...m, userMsg]);
    setInput("");
    setThinking(true);

    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      const res = await fetch("/api/clairea", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          history: messages
            .slice(-10)
            .map((m) => ({ role: m.role, text: m.text })),
        }),
        signal: ctrl.signal,
      });
      const j = await res.json().catch(() => ({}));

      const reply = j?.reply ?? {
        text:
          "I had trouble reaching the server. The contact form on /contact is the surest way to get a real reply.",
        followups: [],
        cta: { label: "Open contact form", href: "/contact" },
      };

      setMessages((m) => [
        ...m,
        {
          id: crypto.randomUUID(),
          role: "clairea",
          text: reply.text,
          followups: reply.followups ?? [],
          cta: reply.cta,
          recommendations: reply.recommendations ?? [],
          escalate: Boolean(reply.escalate),
        },
      ]);
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError") return;
      setMessages((m) => [
        ...m,
        {
          id: crypto.randomUUID(),
          role: "clairea",
          text: "Network hiccup — try again in a moment.",
          followups: [],
        },
      ]);
    } finally {
      setThinking(false);
    }
  }

  /**
   * The visitor accepted the offer to hand this to a person. Flips the
   * bubble into its second state — the guidance message plus the button —
   * rather than navigating straight away, so nobody is thrown off the
   * page by a click they meant as "yes, tell me more".
   */
  function acceptEscalation(id: string) {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === id && m.role === "clairea"
          ? { ...m, escalationAccepted: true }
          : m,
      ),
    );
  }

  /**
   * Park the conversation and send them to the inquiry form.
   *
   * The last thing the visitor actually asked is the question, not
   * whatever they clicked afterwards — so the transcript is searched
   * backwards for the last user turn rather than assuming a position.
   */
  function handoff() {
    const lastUser = [...messages].reverse().find((m) => m.role === "user");
    const lastClairea = [...messages]
      .reverse()
      .find((m) => m.role === "clairea");

    const payload: StoredEscalation = {
      question: lastUser?.text ?? "",
      reply: lastClairea?.text ?? "",
      transcript: messages
        .slice(-10)
        .map((m) => ({ role: m.role, text: m.text })),
    };

    try {
      sessionStorage.setItem(ESCALATION_KEY, JSON.stringify(payload));
    } catch {
      // Private mode, storage disabled, quota — the form still works,
      // it just opens empty. Losing the prefill is not worth blocking
      // the handoff over.
    }
    window.location.href = "/contact?from=clairea";
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    send(input);
  }

  return (
    <>
      <motion.button
        type="button"
        aria-label={open ? "Close Clairéa" : "Open Clairéa, your assistant"}
        onClick={() => setOpen((v) => !v)}
        whileTap={{ scale: 0.94 }}
        className="fixed bottom-5 right-5 z-50 grid h-14 w-14 place-items-center rounded-full bg-gradient-brand text-cream-50 shadow-glow transition-transform hover:scale-105 sm:bottom-7 sm:right-7"
      >
        {!open ? (
          <span
            aria-hidden
            className="absolute inset-0 -z-10 animate-pulse-ring rounded-full bg-maroon-700/45"
          />
        ) : null}
        <AnimatePresence mode="wait" initial={false}>
          {open ? (
            <motion.span
              key="close"
              initial={{ rotate: -90, opacity: 0 }}
              animate={{ rotate: 0, opacity: 1 }}
              exit={{ rotate: 90, opacity: 0 }}
            >
              <IconClose className="h-6 w-6" />
            </motion.span>
          ) : (
            <motion.span
              key="chat"
              initial={{ rotate: 90, opacity: 0 }}
              animate={{ rotate: 0, opacity: 1 }}
              exit={{ rotate: -90, opacity: 0 }}
            >
              <IconChat className="h-6 w-6" />
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>

      <AnimatePresence>
        {open ? (
          <motion.div
            key="panel"
            role="dialog"
            aria-label="Clairéa assistant"
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="fixed bottom-24 right-3 z-50 flex h-[min(calc(100dvh-8rem),640px)] w-[min(96vw,420px)] flex-col overflow-hidden rounded-3xl border border-ink-900/8 bg-cream-50 shadow-glow sm:bottom-28 sm:right-7"
          >
            <Header onClose={() => setOpen(false)} />

            <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
              {messages.map((m) =>
                m.role === "user" ? (
                  <UserBubble key={m.id} text={m.text} />
                ) : (
                  <ClaireaBubble
                    key={m.id}
                    text={m.text}
                    followups={m.followups}
                    cta={m.cta}
                    recommendations={m.recommendations}
                    escalate={m.escalate}
                    escalationAccepted={m.escalationAccepted}
                    onFollowup={send}
                    onAcceptEscalation={() => acceptEscalation(m.id)}
                    onGoToInquiry={handoff}
                  />
                ),
              )}
              {thinking ? <ThinkingDots /> : null}
            </div>

            <form
              onSubmit={onSubmit}
              className="flex items-end gap-2 border-t border-ink-900/5 bg-white px-3 py-3"
            >
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send(input);
                  }
                }}
                rows={1}
                placeholder="Ask Clairéa anything…"
                aria-label="Message Clairéa"
                className="max-h-32 min-h-[2.5rem] flex-1 resize-none rounded-2xl border border-ink-900/10 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10"
              />
              <button
                type="submit"
                aria-label="Send"
                disabled={!input.trim() || thinking}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-maroon-800 text-cream-50 transition-all hover:bg-maroon-700 disabled:opacity-40"
              >
                <IconSend className="h-4 w-4" />
              </button>
            </form>
            <p className="bg-white px-4 pb-3 text-[0.7rem] leading-snug text-ink-700">
              Chats aren&apos;t saved. Please don&apos;t share passwords or account numbers.{" "}
              <a href="/privacy" className="text-maroon-800 underline underline-offset-2">
                Privacy
              </a>
            </p>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}

/* ─── Subcomponents ──────────────────────────────────────────────────── */

function Header({ onClose }: { onClose: () => void }) {
  return (
    <div className="relative flex items-center gap-3 overflow-hidden bg-gradient-to-br from-maroon-900 via-maroon-800 to-maroon-700 px-5 py-4 text-cream-50">
      <div aria-hidden className="absolute inset-0 bg-grain opacity-25" />
      <div className="relative grid h-10 w-10 place-items-center rounded-full bg-cream-50/15 backdrop-blur">
        <IconSparkle className="h-5 w-5 text-gold-400" />
      </div>
      <div className="relative flex-1">
        <p className="font-display text-lg leading-none">Clairéa</p>
        <p className="text-xs text-cream-100/70">Your MCPS guide · clarity, on demand</p>
      </div>
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="relative grid h-8 w-8 place-items-center rounded-full text-cream-50/80 hover:bg-cream-50/10 hover:text-cream-50"
      >
        <IconClose className="h-4 w-4" />
      </button>
    </div>
  );
}

function UserBubble({ text }: { text: string }) {
  return (
    <div className="flex justify-end">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-[85%] rounded-2xl rounded-br-md bg-maroon-800 px-4 py-2.5 text-sm text-cream-50"
      >
        {text}
      </motion.div>
    </div>
  );
}

function ClaireaBubble({
  text,
  followups,
  cta,
  recommendations,
  escalate,
  escalationAccepted,
  onFollowup,
  onAcceptEscalation,
  onGoToInquiry,
}: {
  text: string;
  followups?: string[];
  cta?: { label: string; href: string };
  recommendations?: Recommendation[];
  escalate?: boolean;
  escalationAccepted?: boolean;
  onFollowup: (s: string) => void;
  onAcceptEscalation: () => void;
  onGoToInquiry: () => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-[88%] rounded-2xl rounded-bl-md bg-white px-4 py-3 text-sm text-ink-900 shadow-soft ring-1 ring-ink-900/5"
      >
        {text}
      </motion.div>

      {recommendations && recommendations.length > 0 ? (
        <div className="space-y-2">
          {recommendations.map((r) => (
            <RecommendationCard key={r.href} rec={r} />
          ))}
        </div>
      ) : null}

      {cta ? (
        <Link
          href={cta.href}
          className="group inline-flex w-fit items-center gap-1.5 rounded-full border border-maroon-700/20 bg-maroon-50 px-4 py-1.5 text-xs font-medium text-maroon-800 transition hover:border-maroon-700 hover:bg-maroon-100"
        >
          {cta.label}
          <IconArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </Link>
      ) : null}

      {/* The handover. Two states: the offer, then — once accepted — the
          reassurance that the conversation travels with them, and the
          button that takes them there. */}
      {escalate ? (
        escalationAccepted ? (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex w-fit max-w-[88%] flex-col gap-2.5 rounded-2xl border border-maroon-700/20 bg-maroon-50 px-4 py-3"
          >
            <p className="text-sm text-ink-900">
              I’ll help you submit an inquiry. Don’t worry — I’ve already
              included our conversation, so the team will have the context
              behind your question.
            </p>
            <button
              type="button"
              onClick={onGoToInquiry}
              className="group inline-flex w-fit items-center gap-1.5 rounded-full bg-maroon-800 px-4 py-2 text-xs font-medium text-cream-50 transition hover:bg-maroon-700"
            >
              Go to the inquiry form
              <IconArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </button>
          </motion.div>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={onAcceptEscalation}
              className="rounded-full bg-maroon-800 px-3 py-1.5 text-xs font-medium text-cream-50 transition hover:bg-maroon-700"
            >
              Yes, submit an inquiry
            </button>
          </div>
        )
      ) : null}

      {followups && followups.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {followups.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => onFollowup(f)}
              className="rounded-full border border-ink-900/10 bg-white px-3 py-1.5 text-xs text-ink-900 transition hover:border-maroon-700 hover:text-maroon-800"
            >
              {f}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function RecommendationCard({ rec }: { rec: Recommendation }) {
  const Icon = rec.kind === "post" ? IconBookOpen : IconStar;
  return (
    <Link
      href={rec.href}
      className="group flex items-center gap-3 rounded-2xl border border-ink-900/8 bg-white px-3 py-2.5 transition hover:border-maroon-700/30 hover:shadow-soft"
    >
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-maroon-50 text-maroon-800">
        <Icon className="h-4 w-4" />
      </span>
      <span className="flex-1 min-w-0">
        <span className="flex items-center gap-2">
          <span className="line-clamp-1 text-sm font-medium text-ink-900">{rec.title}</span>
          {rec.badge ? (
            <span
              className={cn(
                "shrink-0 rounded-full px-1.5 py-0.5 text-[0.7rem] font-semibold uppercase tracking-wider",
                rec.badge === "Premium"
                  ? "bg-gold-500/20 text-gold-600"
                  : "bg-maroon-50 text-maroon-800",
              )}
            >
              {rec.badge}
            </span>
          ) : null}
        </span>
        {rec.sub ? (
          <span className="line-clamp-1 text-xs text-ink-400">{rec.sub}</span>
        ) : null}
      </span>
      <IconArrowUpRight className="h-4 w-4 shrink-0 text-ink-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-maroon-800" />
    </Link>
  );
}

function ThinkingDots() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="flex items-center gap-1 px-2 py-1 text-ink-400"
    >
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="h-1.5 w-1.5 rounded-full bg-maroon-800"
          animate={{ opacity: [0.25, 1, 0.25], y: [0, -2, 0] }}
          transition={{
            duration: 1.0,
            repeat: Infinity,
            delay: i * 0.15,
            ease: "easeInOut",
          }}
        />
      ))}
    </motion.div>
  );
}
