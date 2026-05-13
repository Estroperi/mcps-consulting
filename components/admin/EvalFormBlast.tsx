"use client";

import * as React from "react";
import {
  IconSend,
  IconArrowUpRight,
  IconCheck,
} from "@/components/icons/Icon";

interface Props {
  eventTitle: string;
  registrantEmails: string[];
}

/**
 * Admin tool: paste a Google Form URL → "Email evaluation to all" opens
 * Gmail compose in a new tab with all registrant emails as BCC and the
 * form link in the body. No backend email service needed — the admin
 * sends from their own Google account.
 *
 * Two safety touches:
 *   - Validates that the URL looks like a Google Forms link.
 *   - BCC's the registrants so emails aren't exposed across the recipient list.
 */
export function EvalFormBlast({ eventTitle, registrantEmails }: Props) {
  const [url, setUrl] = React.useState("");
  const [touched, setTouched] = React.useState(false);

  const looksLikeForm =
    url.startsWith("https://docs.google.com/forms/") ||
    url.startsWith("https://forms.gle/");
  const ready = looksLikeForm && registrantEmails.length > 0;

  function gmailUrl() {
    const subject = `Evaluation form — ${eventTitle}`;
    const body = [
      `Hi,`,
      ``,
      `Thank you for joining "${eventTitle}".`,
      `When you have a moment, please share your feedback through this short form:`,
      ``,
      url,
      ``,
      `Your responses help us shape the next session.`,
      ``,
      `— Coach Tina + the MCPS team`,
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
            Post-event evaluation
          </p>
          <h2 className="mt-1 font-display text-xl text-ink-900">
            Email a Google Form to all registrants.
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-ink-400">
            Paste your Google Form URL — clicking the button opens Gmail with
            the form in the body and every registrant&rsquo;s email in BCC.
          </p>
        </div>
        <span className="rounded-full bg-bone-100 px-3 py-1 text-[0.65rem] font-medium uppercase tracking-[0.18em] text-cocoa-700">
          {registrantEmails.length} recipient
          {registrantEmails.length === 1 ? "" : "s"}
        </span>
      </div>

      <div className="mt-5">
        <label className="block">
          <span className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-400">
            Google Form URL
          </span>
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onBlur={() => setTouched(true)}
            placeholder="https://docs.google.com/forms/d/e/.../viewform"
            className="mt-1.5 w-full rounded-2xl border border-ink-900/10 bg-white px-4 py-3 text-sm text-ink-900 outline-none transition focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10"
          />
        </label>
        {touched && url && !looksLikeForm ? (
          <p className="mt-2 text-xs text-maroon-800">
            That doesn&rsquo;t look like a Google Form link — paste the
            <code className="ml-1 rounded bg-bone-100 px-1.5 py-0.5">docs.google.com/forms/…</code>
            or
            <code className="ml-1 rounded bg-bone-100 px-1.5 py-0.5">forms.gle/…</code>
            URL.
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
          Email evaluation to all
          <IconArrowUpRight className="h-4 w-4" />
        </a>
      </div>
    </article>
  );
}
