"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import {
  IconBell,
  IconMail,
  IconCalendar,
  IconBookOpen,
  IconUsers,
  IconChat,
  IconHeart,
  IconSparkle,
  IconClose,
} from "@/components/icons/Icon";

/** Mirrors lib/admin/activity.ts, which is server-only. */
type ActivityKind =
  | "signed_up"
  | "account_deleted"
  | "subscribed"
  | "event_registered"
  | "booking_requested"
  | "enrolled"
  | "inquiry"
  | "commented";

type Activity = {
  id: string;
  kind: ActivityKind;
  name: string;
  email?: string;
  text: string;
  meta?: string;
  href: string;
  at: string;
};

/**
 * The admin's bell, after Facebook's: a vertical panel that drops from
 * the icon, each line a person — their initials, their name in bold, what
 * they did — with a dot until it's been opened. Clicking a line marks it
 * read and goes to the page where that thing is handled.
 *
 * What counts as unread is kept in this browser (localStorage): which
 * lines have been opened, and when "mark all as read" was last pressed.
 * Good enough for a console two people share, and it needs no table.
 * If storage is unavailable, everything simply reads as unread.
 */

const STORE_KEY = "mcps.admin.activity.v1";
type ReadState = { ids: string[]; allBefore: string | null };

function loadRead(): ReadState {
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (!raw) return { ids: [], allBefore: null };
    const j = JSON.parse(raw) as Partial<ReadState>;
    return { ids: Array.isArray(j.ids) ? j.ids.slice(-300) : [], allBefore: j.allBefore ?? null };
  } catch {
    return { ids: [], allBefore: null };
  }
}

function saveRead(s: ReadState) {
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(s));
  } catch {
    /* private window, blocked storage — the dots just stay */
  }
}

const KIND: Record<ActivityKind, { icon: typeof IconBell; tone: string }> = {
  signed_up: { icon: IconSparkle, tone: "bg-gold-500" },
  account_deleted: { icon: IconClose, tone: "bg-ink-400" },
  subscribed: { icon: IconMail, tone: "bg-maroon-700" },
  event_registered: { icon: IconUsers, tone: "bg-gold-500" },
  booking_requested: { icon: IconCalendar, tone: "bg-cocoa-700" },
  enrolled: { icon: IconBookOpen, tone: "bg-maroon-900" },
  inquiry: { icon: IconChat, tone: "bg-maroon-800" },
  commented: { icon: IconHeart, tone: "bg-cocoa-700" },
};

function initials(s: string): string {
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

function ago(iso: string, now: number): string {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d}d`;
  const w = Math.round(d / 7);
  if (w < 5) return `${w}w`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function AdminBell() {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = React.useState(false);
  const [tab, setTab] = React.useState<"all" | "unread">("all");
  const [items, setItems] = React.useState<Activity[] | null>(null);
  const [read, setRead] = React.useState<ReadState>({ ids: [], allBefore: null });
  const [now, setNow] = React.useState(() => Date.now());
  const wrap = React.useRef<HTMLDivElement>(null);

  const load = React.useCallback(async () => {
    try {
      const r = await fetch("/api/admin/activity", { cache: "no-store" });
      const j = await r.json();
      if (j?.ok) setItems(j.items as Activity[]);
    } catch {
      /* keep what we had */
    }
    setNow(Date.now());
  }, []);

  React.useEffect(() => {
    setRead(loadRead());
    void load();
    const t = window.setInterval(load, 60_000);
    return () => window.clearInterval(t);
  }, [load]);

  React.useEffect(() => setOpen(false), [pathname]);

  React.useEffect(() => {
    if (!open) return;
    void load();
    const onDown = (e: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, load]);

  const isUnread = (a: Activity) =>
    !read.ids.includes(a.id) && (!read.allBefore || a.at > read.allBefore);

  const list = items ?? [];
  const unread = list.filter(isUnread);
  const shown = tab === "unread" ? unread : list;

  function openItem(a: Activity) {
    const next = { ...read, ids: [...read.ids.filter((x) => x !== a.id), a.id] };
    setRead(next);
    saveRead(next);
    setOpen(false);
    router.push(a.href);
  }

  function markAll() {
    const next = { ids: [], allBefore: new Date().toISOString() };
    setRead(next);
    saveRead(next);
  }

  return (
    <div ref={wrap} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={unread.length ? `Notifications, ${unread.length} unread` : "Notifications"}
        className={cn(
          "relative grid h-10 w-10 place-items-center rounded-full border transition",
          open
            ? "border-maroon-800 bg-maroon-800 text-cream-50"
            : "border-cocoa-700/15 bg-bone-50 text-maroon-800 hover:border-maroon-700/40",
        )}
      >
        <IconBell className="h-5 w-5" />
        {unread.length > 0 ? (
          <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-maroon-700 px-1 text-[0.7rem] font-bold tabular-nums text-cream-50 ring-2 ring-cream-50">
            {unread.length > 9 ? "9+" : unread.length}
          </span>
        ) : null}
      </button>

      <AnimatePresence>
        {open ? (
          <motion.div
            role="dialog"
            aria-label="Notifications"
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            className="absolute right-0 top-12 z-50 flex max-h-[min(34rem,calc(100dvh-7rem))] w-[min(23rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-cocoa-700/10 bg-bone-50 shadow-warm-glow"
          >
            <div className="flex items-center justify-between px-4 pb-2 pt-4">
              <p className="font-display text-xl text-ink-900">Notifications</p>
              {unread.length > 0 ? (
                <button
                  type="button"
                  onClick={markAll}
                  className="text-xs font-medium text-maroon-800 hover:underline"
                >
                  Mark all as read
                </button>
              ) : null}
            </div>
            <div className="flex gap-1.5 px-4 pb-3">
              {(["all", "unread"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={cn(
                    "rounded-full px-3.5 py-1 text-sm font-medium capitalize transition",
                    tab === t
                      ? "bg-maroon-800 text-cream-50"
                      : "text-ink-900 hover:bg-bone-100",
                  )}
                >
                  {t}
                  {t === "unread" && unread.length > 0 ? ` (${unread.length})` : ""}
                </button>
              ))}
            </div>

            <ul className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
              {items === null ? (
                <li className="px-3 py-8 text-center text-sm text-ink-400">Loading…</li>
              ) : shown.length === 0 ? (
                <li className="px-3 py-10 text-center text-sm text-ink-400">
                  {tab === "unread" ? "You're all caught up." : "Nothing yet."}
                </li>
              ) : (
                shown.map((a) => {
                  const k = KIND[a.kind] ?? { icon: IconBell, tone: "bg-cocoa-700" };
                  const Icon = k.icon;
                  const fresh = isUnread(a);
                  return (
                    <li key={a.id}>
                      <button
                        type="button"
                        onClick={() => openItem(a)}
                        className={cn(
                          "flex w-full items-start gap-3 rounded-xl px-2.5 py-2.5 text-left transition hover:bg-bone-100",
                          fresh && "bg-maroon-50/50",
                        )}
                      >
                        <span className="relative shrink-0">
                          <span className="grid h-11 w-11 place-items-center rounded-full bg-maroon-100 font-display text-sm text-maroon-800">
                            {initials(a.name)}
                          </span>
                          <span
                            className={cn(
                              "absolute -bottom-0.5 -right-0.5 grid h-5 w-5 place-items-center rounded-full text-cream-50 ring-2 ring-bone-50",
                              k.tone,
                            )}
                          >
                            <Icon className="h-3 w-3" />
                          </span>
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm leading-snug text-ink-700">
                            <b className="font-semibold text-ink-900">{a.name}</b> {a.text}
                          </span>
                          <span
                            className={cn(
                              "mt-0.5 block text-xs",
                              fresh ? "font-semibold text-maroon-800" : "text-ink-400",
                            )}
                          >
                            {ago(a.at, now)}
                            {a.meta ? <span className="font-normal text-ink-400"> · {a.meta}</span> : null}
                          </span>
                        </span>
                        {fresh ? (
                          <span aria-label="unread" className="mt-4 h-2.5 w-2.5 shrink-0 rounded-full bg-maroon-700" />
                        ) : null}
                      </button>
                    </li>
                  );
                })
              )}
            </ul>

            <Link
              href="/admin/notifications"
              className="border-t border-cocoa-700/10 px-4 py-3 text-center text-sm font-medium text-maroon-800 hover:bg-bone-100"
            >
              See all
            </Link>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
