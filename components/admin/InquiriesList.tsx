"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { ContactRequest } from "@/lib/db/store";
import { Reveal } from "@/components/ui/Reveal";
import { formatDate } from "@/lib/utils";
import {
  IconChat,
  IconArrowUpRight,
  IconMail,
  IconCheck,
  IconChevronDown,
} from "@/components/icons/Icon";
import { cn } from "@/lib/utils";

const REASON_LABEL: Record<string, string> = {
  consult: "Consulting",
  training: "Training",
  speaking: "Speaking",
  media: "Media",
  other: "Other",
};

const STORAGE_KEY = "mcps:inquiries:read";

function gmailComposeHref(to: string, subject: string) {
  const params = new URLSearchParams({
    view: "cm",
    fs: "1",
    to,
    su: subject,
  });
  return `https://mail.google.com/mail/?${params.toString()}`;
}

export function InquiriesList({ inquiries }: { inquiries: ContactRequest[] }) {
  const [readIds, setReadIds] = React.useState<Set<string>>(new Set());
  const [expandedId, setExpandedId] = React.useState<string | null>(null);
  const [filter, setFilter] = React.useState<"all" | "unread" | "read">("all");

  // Load read state from localStorage on mount.
  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const arr = JSON.parse(raw) as string[];
        setReadIds(new Set(arr));
      }
    } catch {
      /* localStorage may be blocked in private mode */
    }
  }, []);

  const persistRead = React.useCallback((next: Set<string>) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify([...next]));
    } catch {
      /* ignore */
    }
  }, []);

  function markRead(id: string) {
    setReadIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      persistRead(next);
      return next;
    });
  }

  function toggleRead(id: string) {
    setReadIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      persistRead(next);
      return next;
    });
  }

  function toggleExpand(id: string) {
    setExpandedId((cur) => (cur === id ? null : id));
    markRead(id);
  }

  const unreadCount = inquiries.filter((i) => !readIds.has(i.id)).length;
  const filtered = inquiries.filter((i) => {
    const isRead = readIds.has(i.id);
    if (filter === "unread") return !isRead;
    if (filter === "read") return isRead;
    return true;
  });

  if (inquiries.length === 0) {
    return (
      <Reveal>
        <div className="rounded-3xl border-2 border-dashed border-maroon-700/20 bg-bone-50/60 p-10 text-center">
          <IconChat className="mx-auto h-6 w-6 text-maroon-700/50" />
          <p className="mt-3 font-script text-2xl text-maroon-700/80 -rotate-2">
            inbox zero
          </p>
          <p className="mt-2 text-sm text-ink-400">
            No contact form submissions yet.
          </p>
        </div>
      </Reveal>
    );
  }

  return (
    <>
      <Reveal>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-ink-400">
            <span className="font-semibold text-ink-900">{unreadCount}</span> unread
            of {inquiries.length} total
          </p>
          <div className="inline-flex items-center rounded-full border border-ink-900/10 bg-white p-1">
            {(["all", "unread", "read"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={cn(
                  "rounded-full px-3 py-1.5 text-xs font-medium uppercase tracking-wider transition-colors",
                  filter === f
                    ? "bg-ink-900 text-cream-50"
                    : "text-ink-400 hover:text-ink-900",
                )}
              >
                {f}
              </button>
            ))}
          </div>
        </div>
      </Reveal>

      <div className="space-y-3">
        {filtered.map((c) => {
          const isRead = readIds.has(c.id);
          const isExpanded = expandedId === c.id;
          return (
            <Reveal key={c.id}>
              <article
                className={cn(
                  "card overflow-hidden transition-shadow",
                  !isRead && "ring-1 ring-maroon-700/30 shadow-soft",
                )}
              >
                <button
                  type="button"
                  onClick={() => toggleExpand(c.id)}
                  className="block w-full p-6 text-left"
                  aria-expanded={isExpanded}
                >
                  <header className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        aria-hidden
                        className={cn(
                          "h-2.5 w-2.5 shrink-0 rounded-full transition-colors",
                          isRead ? "bg-cocoa-700/20" : "bg-maroon-700",
                        )}
                      />
                      <div className="min-w-0">
                        <p
                          className={cn(
                            "truncate text-ink-900",
                            isRead ? "font-medium" : "font-semibold",
                          )}
                        >
                          {c.name}
                        </p>
                        <p className="truncate text-xs text-ink-400">{c.email}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-right">
                      {/* Flagged in the collapsed row, not just inside the
                          expanded panel — whether a question already
                          defeated Clairéa changes how you read it, and
                          that has to be visible while triaging the list. */}
                      {c.source === "clairea" ? (
                        <span className="rounded-full bg-maroon-800 px-2.5 py-0.5 text-[0.6rem] font-bold uppercase tracking-[0.18em] text-cream-50">
                          Escalated from AI
                        </span>
                      ) : null}
                      <span className="rounded-full bg-bone-100 px-2.5 py-0.5 text-[0.6rem] font-bold uppercase tracking-[0.18em] text-cocoa-700">
                        {REASON_LABEL[c.reason] ?? c.reason}
                      </span>
                      <span className="text-xs text-ink-400">
                        {formatDate(c.created_at)}
                      </span>
                      <IconChevronDown
                        className={cn(
                          "h-4 w-4 text-ink-400 transition-transform",
                          isExpanded && "rotate-180",
                        )}
                      />
                    </div>
                  </header>
                  <p
                    className={cn(
                      "mt-3 text-sm leading-relaxed text-ink-700",
                      isExpanded ? "" : "line-clamp-2",
                    )}
                  >
                    {c.message}
                  </p>
                </button>

                <AnimatePresence initial={false}>
                  {isExpanded ? (
                    <motion.div
                      key="expanded"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden border-t border-cocoa-700/5 bg-bone-50/60"
                    >
                      {/* The conversation that led here. Reading it before
                          replying is the whole point of carrying it —
                          otherwise the customer explains twice. */}
                      {c.ai_context ? (
                        <div className="border-b border-cocoa-700/5 p-6">
                          <p className="text-[0.65rem] font-semibold uppercase tracking-[0.22em] text-ink-400">
                            Conversation with Clairéa
                          </p>
                          <p className="mt-2 text-sm text-ink-900">
                            <span className="font-semibold">Asked:</span>{" "}
                            {c.ai_context.question}
                          </p>
                          <ul className="mt-3 space-y-2 rounded-2xl bg-white/60 p-4 ring-1 ring-cocoa-700/8">
                            {c.ai_context.transcript.map((t, i) => (
                              <li key={i} className="text-xs">
                                <span className="font-semibold uppercase tracking-[0.12em] text-maroon-800">
                                  {t.role === "user" ? "Customer" : "Clairéa"}
                                </span>
                                <p className="mt-0.5 text-ink-700">{t.text}</p>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}

                      <div className="grid gap-4 p-6 md:grid-cols-[1fr_auto] md:items-center">
                        <div>
                          <p className="text-[0.65rem] font-semibold uppercase tracking-[0.22em] text-ink-400">
                            Sender
                          </p>
                          <p className="mt-1 font-display text-lg text-ink-900">
                            {c.name}
                          </p>
                          <a
                            href={`mailto:${c.email}`}
                            className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-maroon-800 underline-grow"
                          >
                            <IconMail className="h-4 w-4" />
                            {c.email}
                          </a>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleRead(c.id);
                            }}
                            className="btn-ghost"
                          >
                            <IconCheck className="h-4 w-4" />
                            Mark as {isRead ? "unread" : "read"}
                          </button>
                          <a
                            href={gmailComposeHref(
                              c.email,
                              `Re: your inquiry to MCPS Consulting`,
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn-primary"
                          >
                            Reply in Gmail
                            <IconArrowUpRight className="h-4 w-4" />
                          </a>
                        </div>
                      </div>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </article>
            </Reveal>
          );
        })}

        {filtered.length === 0 ? (
          <p className="py-10 text-center text-sm text-ink-400">
            Nothing to show in this filter.
          </p>
        ) : null}
      </div>
    </>
  );
}
