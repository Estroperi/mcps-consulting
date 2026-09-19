"use client";

import * as React from "react";
import { IconSend, IconArrowUpRight, IconCheck } from "@/components/icons/Icon";

interface Props {
  eventTitle: string;
  /** When the event runs, already written out for the email, e.g.
   *  "Friday, October 3, 2026 at 2:00 PM (PHT)". */
  when: string;
  registrantEmails: string[];
}

/**
 * Admin tool: paste the event's meeting link → "Email meeting link to all"
 * opens Gmail compose in a new tab, every registrant in BCC and the link
 * in the body. The admin sends it from their own Google account, so there
 * is no email service to configure.
 *
 * This replaced a Google Form evaluation blast. What registrants actually
 * need from the team is the link to get into the event; the evaluation
 * was a nice-to-have that was asking them for something before they had
 * been given anything.
 *
 * Any https link is accepted — Google Meet, Zoom, Teams or anything else
 * the team hosts on. Recipients are BCC'd so nobody sees anyone else's
 * address.
 */
export function MeetingLinkBlast({ eventTitle, when, registrantEmails }: Props) {
  const [url, setUrl] = React.useState("");
  const [touched, setTouched] = React.useState(false);

  const isLink = /^https:\/\/\S+\.\S+/.test(url.trim());
  const ready = isLink && registrantEmails.length > 0;

  function gmailUrl() {
    const link = url.trim();
    const subject = `Your meeting link — ${eventTitle}`;
    const body = [
      `Hi,`,
      ``,
      `Thank you for registering for "${eventTitle}".`,
      `It runs on ${when}. Here is the link to join:`,
      ``,
      link,
      ``,
      `We'd suggest joining a few minutes early so we can start on time.`,
      ``,
      `See you there,`,
      `Coach Tina + the MCPS team`,
    ].join("\n");
    const params = new URLSearchParams({
      view: "cm",
      fs: "1",
      bcc: registrantEmails.join(","),
      su: subject,
      body,
    });
    return `https://mail.google.com/mail/?${params.toString()}`;
  }

  return (
    <article className="card mt-10 p-6 md:p-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-2 text-[0.65rem] font-semibold uppercase tracking-[0.22em] text-maroon-800">
            <IconSend className="h-3.5 w-3.5" />
            Meeting link
          </p>
          <h2 className="mt-1 font-display text-xl text-ink-900">
            Email the meeting link to all registrants.
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-ink-400">
            Paste the Google Meet or Zoom link — clicking the button opens Gmail
            with the link and the event&rsquo;s date in the body, and every
            registrant&rsquo;s email in BCC.
          </p>
        </div>
        <span className="rounded-full bg-bone-100 px-3 py-1 text-[0.65rem] font-medium uppercase tracking-[0.18em] text-cocoa-700">
          {registrantEmails.length} recipient
          {registrantEmails.length === 1 ? "" : "s"}
        </span>
      </div>

      <div className="mt-5">
        <label className="block" htmlFor="meeting-link-url">
          <span className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-400">
            Meeting link
          </span>
          <input
            id="meeting-link-url"
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onBlur={() => setTouched(true)}
            placeholder="https://meet.google.com/abc-defg-hij"
            className="mt-1.5 w-full rounded-2xl border border-ink-900/10 bg-white px-4 py-3 text-sm text-ink-900 outline-none transition focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10"
          />
        </label>
        {touched && url && !isLink ? (
          <p className="mt-2 text-xs text-maroon-800">
            That doesn&rsquo;t look like a meeting link — paste the full address,
            starting with
            <code className="ml-1 rounded bg-bone-100 px-1.5 py-0.5">https://</code>.
          </p>
        ) : null}
        {registrantEmails.length === 0 ? (
          <p className="mt-2 text-xs text-ink-400">
            Nobody has registered yet, so there&rsquo;s no one to send it to.
          </p>
        ) : null}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-cocoa-700/10 pt-5">
        <p className="inline-flex items-center gap-2 text-xs text-ink-400">
          <IconCheck className="h-4 w-4 text-maroon-800" />
          Recipients BCC&rsquo;d so emails aren&rsquo;t exposed.
        </p>
        <a
          aria-disabled={!ready}
          href={ready ? gmailUrl() : undefined}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => {
            if (!ready) e.preventDefault();
          }}
          className={`btn-primary ${ready ? "" : "pointer-events-none opacity-50"}`}
        >
          Email meeting link to all
          <IconArrowUpRight className="h-4 w-4" />
        </a>
      </div>
    </article>
  );
}
