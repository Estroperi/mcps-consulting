"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { type Booking } from "@/lib/db/store";
import { cn } from "@/lib/utils";
import {
  preferredTimesOf,
  localHHMM,
  notesWithoutPreferred,
  to12h,
  hasLapsed,
  openTimesOf,
} from "@/lib/schedule/preferred";
import { formatManila } from "@/lib/time/manila";
import { splitTopic, topicList } from "@/lib/schedule/topics";
import { OTHER_REJECTION, REJECTION_REASONS } from "@/lib/schedule/rejection";
import { focusBooking } from "@/components/admin/BookingsList";
import { IconArrowRight, IconArrowUpRight, IconClose, IconSend } from "@/components/icons/Icon";

type Row = Booking & {
  meeting_link?: string;
  meeting_provider?: string;
  rejection_reason?: string;
};

/** "Approved", never "confirmed" — the client's word for it. */
export const STATUS_LABEL: Record<Booking["status"], string> = {
  pending: "Pending",
  confirmed: "Approved",
  rejected: "Rejected",
  cancelled: "Cancelled",
  completed: "Completed",
};

const STATUS_STYLE: Record<Booking["status"], string> = {
  pending: "bg-gold-500/15 text-cocoa-900 ring-gold-500/30",
  confirmed: "bg-maroon-50 text-maroon-800 ring-maroon-700/20",
  rejected: "bg-cocoa-900 text-cream-50 ring-cocoa-900",
  cancelled: "bg-bone-100 text-ink-400 ring-cocoa-700/10",
  completed: "bg-bone-100 text-cocoa-700 ring-cocoa-700/10",
};

/** A pending request whose date went by unanswered — see hasLapsed. */
const EXPIRED_STYLE = "bg-bone-100 text-ink-400 ring-cocoa-700/10";

const PROVIDERS = [
  { id: "meet", label: "Google Meet" },
  { id: "zoom", label: "Zoom" },
  { id: "other", label: "Other" },
] as const;
type Provider = (typeof PROVIDERS)[number]["id"];

/**
 * One booking request, and the whole decision on it.
 *
 * The admin no longer confirms and then, separately, adds a link and
 * marks it complete. A request is answered once, one of two ways:
 *
 *   approve — pick one of the customer's times, choose Meet/Zoom, paste
 *             the link, Send link. Sending is the approval.
 *   reject  — the fourth button after the times. The times and the link
 *             lock, a reason is asked for, Send rejection.
 *
 * Each path shuts the other: choosing Reject disables the times, and
 * picking a time greys out the other two and Reject (client, 9 October
 * 2026) — click the picked time again to change your mind. And a decision
 * stands — once sent, the row shows what was decided and offers nothing
 * to change it.
 * The endpoint refuses to change a rejection too, whatever the page does.
 *
 * Time decides too. A time that has already gone today can't be picked,
 * and a request whose date went by unanswered shows as expired with no
 * decision to make — there is nothing left to approve or reject.
 */
export function BookingRow({
  booking,
  highlight = false,
  faded = false,
  gcalReady = false,
}: {
  /** A consultant's Google Calendar is connected: offer a Meet link. */
  gcalReady?: boolean;
  booking: Row;
  /** Opened from the calendar's day list — flashes so the eye finds it. */
  highlight?: boolean;
  /** Expired or completed, at the end of All. */
  faded?: boolean;
}) {
  const router = useRouter();
  const picks = preferredTimesOf(booking);
  const open = new Set(openTimesOf(booking));
  const lapsed = hasLapsed(booking);
  const held = localHHMM(booking.scheduled_at);
  const { topic, rest: notes } = splitTopic(notesWithoutPreferred(booking.notes));

  const [choice, setChoice] = React.useState<string | "reject" | null>(null);
  const [provider, setProvider] = React.useState<Provider>(
    (booking.meeting_provider as Provider) ?? "meet",
  );
  const [link, setLink] = React.useState("");
  const [reasonChoice, setReasonChoice] = React.useState("");
  const [otherReason, setOtherReason] = React.useState("");
  const reason = reasonChoice === OTHER_REJECTION ? otherReason : reasonChoice;
  const [busy, setBusy] = React.useState(false);
  const [meetBusy, setMeetBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const pending = booking.status === "pending" && !lapsed;
  const rejecting = choice === "reject";
  const timeChosen = choice !== null && choice !== "reject";
  const linkOk = /^https:\/\/\S+\.\S+/.test(link.trim());

  const day = formatManila(booking.scheduled_at, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  const when = formatManila(booking.scheduled_at, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

  async function send(payload: Record<string, unknown>, after?: () => void) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/bookings/${booking.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.ok) {
        setError(j?.error ?? "That didn't go through — try again.");
        setBusy(false);
        return;
      }
      router.refresh();
      after?.();
    } catch {
      setError("Network error — check your connection.");
      setBusy(false);
    }
  }

  function sendLink() {
    if (!timeChosen || !linkOk) return;
    void send({
      time: choice,
      status: "confirmed",
      meeting_link: link.trim(),
      meeting_provider: provider,
    });
  }

  function createMeet() {
    if (!timeChosen) return;
    setMeetBusy(true);
    void send({ time: choice, status: "confirmed", auto_meet: true }).finally(() =>
      setMeetBusy(false),
    );
  }

  function sendRejection() {
    if (!rejecting || !reason.trim()) return;
    // Straight to the Rejected list once it's sent (client, 10 October 2026).
    void send({ status: "rejected", rejection_reason: reason.trim() }, () =>
      focusBooking(booking.id, "rejected"),
    );
  }

  return (
    <article
      id={`booking-${booking.id}`}
      className={cn(
        "scroll-mt-28 rounded-2xl border border-cocoa-700/8 bg-bone-50 p-4 transition hover:shadow-soft md:p-5",
        faded && "opacity-55 hover:opacity-90",
        highlight && "ring-2 ring-maroon-700 ring-offset-2 ring-offset-cream-50",
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium text-ink-900">{booking.name}</p>
          <p className="text-xs text-ink-400">
            {booking.email}
            {booking.organization ? ` · ${booking.organization}` : ""}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-3 text-right">
          <p className="text-sm font-medium text-maroon-800">
            {pending ? day : when}
          </p>
          <span
            className={cn(
              "rounded-full px-2.5 py-0.5 text-[0.7rem] font-bold uppercase tracking-[0.1em] ring-1",
              lapsed ? EXPIRED_STYLE : STATUS_STYLE[booking.status],
            )}
          >
            {lapsed ? "Expired" : STATUS_LABEL[booking.status]}
          </span>
        </div>
      </div>

      {topic ? (
        <p className="mt-3 text-xs text-ink-700">
          <span className="text-ink-400">{topicList(topic).length > 1 ? "Topics · " : "Topic · "}</span>
          {topicList(topic).map((t) => (
            <span key={t} className="mr-1 inline-block rounded-full bg-maroon-50 px-2.5 py-0.5 font-medium text-maroon-800">
              {t}
            </span>
          ))}
        </p>
      ) : null}
      {notes ? (
        <p className="mt-2 rounded-xl bg-bone-100 px-3 py-2 text-xs italic text-ink-700">
          “{notes}”
        </p>
      ) : null}

      {pending ? (
        <div className="mt-4">
          <p className="text-[0.72rem] font-semibold uppercase tracking-[0.1em] text-ink-400">
            Pick a time, or reject
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {picks.map((t, i) => {
              const on = choice === t;
              // Already gone today — it can't be the time they meet.
              const gone = !open.has(t);
              // Another time is already picked: this one is out of play
              // until that one is clicked off again.
              const other = timeChosen && !on;
              return (
                <button
                  key={t}
                  type="button"
                  disabled={busy || rejecting || gone || other}
                  onClick={() => setChoice(on ? null : t)}
                  aria-pressed={on}
                  title={gone ? "This time has already passed" : undefined}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-40",
                    on
                      ? "border-maroon-800 bg-maroon-800 text-cream-50"
                      : "border-cocoa-700/15 bg-white text-cocoa-700 hover:border-maroon-700/40",
                  )}
                >
                  <span
                    className={cn(
                      "inline-flex h-4 w-4 items-center justify-center rounded-full text-[0.7rem] font-bold",
                      on ? "bg-cream-50/25 text-cream-50" : "bg-gold-500/80 text-cocoa-900",
                    )}
                  >
                    {i + 1}
                  </span>
                  {to12h(t)}
                  {gone ? (
                    <span className="opacity-60">· passed</span>
                  ) : t === held ? (
                    <span className="opacity-60">· first choice</span>
                  ) : null}
                </button>
              );
            })}
            <button
              type="button"
              // A picked time is an approval in progress; a reason typed
              // in is a rejection in progress. Neither can be swapped for
              // the other without undoing it first.
              disabled={busy || timeChosen || (rejecting && reason.trim() !== "")}
              onClick={() => setChoice(rejecting ? null : "reject")}
              aria-pressed={rejecting}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-40",
                rejecting
                  ? "border-cocoa-900 bg-cocoa-900 text-cream-50"
                  : "border-maroon-800/40 bg-white text-maroon-800 hover:border-maroon-800",
              )}
            >
              <IconClose className="h-3.5 w-3.5" />
              Reject
            </button>
          </div>
          {timeChosen ? (
            <p className="mt-1.5 text-[0.72rem] text-ink-400">{to12h(choice as string)} selected. Click it again to change.</p>
          ) : null}

          {/* Approve: link, then send. Disabled while rejecting. */}
          <fieldset
            disabled={busy || !timeChosen}
            className={cn("mt-4 transition-opacity", !timeChosen && "opacity-40")}
          >
            <legend className="text-[0.72rem] font-semibold uppercase tracking-[0.1em] text-ink-400">
              Meeting link {timeChosen ? `· ${to12h(choice as string)}` : ""}
            </legend>
            <div className="mt-2 flex flex-wrap items-stretch gap-2">
              <select
                aria-label="Meeting app"
                value={provider}
                onChange={(e) => setProvider(e.target.value as Provider)}
                className="rounded-2xl border border-cocoa-700/15 bg-white px-3 py-2 text-sm disabled:cursor-not-allowed"
              >
                {PROVIDERS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
              <input
                type="url"
                value={link}
                onChange={(e) => setLink(e.target.value)}
                placeholder="https://meet.google.com/abc-defg-hij"
                className="min-w-[14rem] flex-1 rounded-2xl border border-cocoa-700/15 bg-white px-4 py-2 text-sm outline-none focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10 disabled:cursor-not-allowed"
              />
              <button
                type="button"
                onClick={sendLink}
                disabled={!linkOk}
                className="inline-flex items-center gap-1.5 rounded-full bg-maroon-800 px-4 py-2 text-xs font-medium text-cream-50 disabled:opacity-50"
              >
                <IconSend className="h-3.5 w-3.5" />
                {busy && !meetBusy && timeChosen ? "Sending…" : "Send link"}
              </button>
            </div>
            {gcalReady ? (
              <div className="mt-2">
                <button
                  type="button"
                  onClick={createMeet}
                  disabled={busy || !timeChosen}
                  className="inline-flex items-center gap-1.5 rounded-full border border-maroon-800/40 bg-white px-4 py-2 text-xs font-medium text-maroon-800 transition hover:border-maroon-800 disabled:opacity-50"
                >
                  {meetBusy ? "Creating the Meet link…" : "Create Google Meet link"}
                </button>
                <span className="ml-2 text-[0.72rem] text-ink-400">
                  Approves the request and invites the customer. No pasting needed.
                </span>
              </div>
            ) : null}
            <p className="mt-1.5 text-[0.72rem] text-ink-400">
              Sending approves the request and emails the customer the time and link.
            </p>
          </fieldset>

          {/* Reject: a reason, then send. Only once Reject is chosen. */}
          {rejecting ? (
            <div className="mt-4">
              <p className="text-[0.72rem] font-semibold uppercase tracking-[0.1em] text-ink-400">
                Pick a reason
              </p>
              {/* A list to pick from, and Others for anything it doesn't
                  cover (client, 10 October 2026). */}
              <div role="radiogroup" className="mt-2 flex flex-wrap gap-1.5">
                {REJECTION_REASONS.map((r) => {
                  const on = reasonChoice === r;
                  return (
                    <button
                      key={r}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      disabled={busy}
                      onClick={() => setReasonChoice(on ? "" : r)}
                      className={cn(
                        "rounded-full border px-3 py-1.5 text-left text-xs transition",
                        on
                          ? "border-cocoa-900 bg-cocoa-900 text-cream-50"
                          : "border-cocoa-700/15 bg-white text-cocoa-700 hover:border-maroon-700/40",
                        r === OTHER_REJECTION && !on && "border-dashed",
                      )}
                    >
                      {r}
                    </button>
                  );
                })}
              </div>
              <div className="mt-2.5 flex flex-wrap items-stretch justify-end gap-2">
                {reasonChoice === OTHER_REJECTION ? (
                  <input
                    type="text"
                    value={otherReason}
                    onChange={(e) => setOtherReason(e.target.value)}
                    maxLength={500}
                    autoFocus
                    placeholder="Write the reason the customer will see"
                    className="min-w-[14rem] flex-1 rounded-2xl border border-cocoa-700/15 bg-white px-4 py-2 text-sm outline-none focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10"
                  />
                ) : null}
                <button
                  type="button"
                  onClick={sendRejection}
                  disabled={busy || !reason.trim()}
                  className="inline-flex items-center gap-1.5 rounded-full bg-cocoa-900 px-4 py-2 text-xs font-medium text-cream-50 disabled:opacity-50"
                >
                  {busy ? "Sending…" : "Send rejection"}
                  <IconArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="mt-1.5 text-[0.72rem] text-ink-400">
                A rejection is final — it can&rsquo;t be changed once sent.
              </p>
            </div>
          ) : null}

          {error ? <p className="mt-3 text-xs text-maroon-800">{error}</p> : null}
        </div>
      ) : lapsed ? (
        <p className="mt-3 text-xs text-ink-700">
          <span className="text-ink-400">Expired · </span>
          The date passed before this request was answered, so there&rsquo;s
          nothing left to approve or reject. The customer sees it as expired
          and can book another time.
        </p>
      ) : booking.status === "confirmed" || booking.status === "completed" ? (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-700">
          <span>
            <span className="text-ink-400">Time · </span>
            {when}
          </span>
          {booking.meeting_link ? (
            <a
              href={booking.meeting_link}
              target="_blank"
              rel="noopener noreferrer"
              className="truncate text-maroon-800 underline"
            >
              {PROVIDERS.find((p) => p.id === booking.meeting_provider)?.label ?? "Meeting link"}
              {" · "}
              {booking.meeting_link}
            </a>
          ) : (
            <span className="text-ink-400">No meeting link on file</span>
          )}
          <a
            href={googleCalendarUrl(booking)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-ink-400 transition hover:text-maroon-800"
          >
            Add to Google Calendar <IconArrowUpRight className="h-3 w-3" />
          </a>
        </div>
      ) : booking.status === "rejected" ? (
        <p className="mt-3 text-xs text-ink-700">
          <span className="text-ink-400">Reason · </span>
          {booking.rejection_reason || "No reason recorded."}
        </p>
      ) : null}
    </article>
  );
}

/**
 * A Google Calendar quick-add link for an approved meeting — no OAuth: it
 * opens Google Calendar's own "Create event" form, filled in.
 */
function googleCalendarUrl(b: Row): string {
  const start = new Date(b.scheduled_at);
  const end = new Date(start.getTime() + b.duration_minutes * 60 * 1000);
  const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const details = [
    `Client: ${b.name}`,
    `Email: ${b.email}`,
    b.organization ? `Organization: ${b.organization}` : "",
    b.notes ? `\nNotes:\n${b.notes}` : "",
    b.meeting_link ? `\nMeeting link: ${b.meeting_link}` : "",
  ]
    .filter(Boolean)
    .join("\n");
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `MCPS · ${b.name}`,
    dates: `${fmt(start)}/${fmt(end)}`,
    details,
    location: b.meeting_link ?? "Online",
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
