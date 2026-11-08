/**
 * Terms and Conditions — the text, and whether this log-in has accepted it.
 *
 * The client's revision of 9 November 2026: the Terms link leaves the
 * footer, and instead a customer sees the terms at EVERY log-in and must
 * press "I accept" before using the site. So acceptance belongs to the
 * log-in, not to the account: a session cookie, cleared whenever someone
 * logs in (AuthForm), comes back from an emailed sign-in link (the auth
 * callback) or logs out (the sign-out route). components/account/TermsGate.tsx
 * shows the terms while it is missing.
 *
 * It is a consent step, not an access control: the pages behind it still
 * check the session themselves.
 */

export const TERMS_COOKIE = "mcps_terms";

/** Shown under the title of the terms, and on /terms. */
export const TERMS_UPDATED = "November 2026";

export type TermsSection = { heading: string; body: string[] };

/** Written to what the system does — nothing here promises a feature it lacks. */
export const TERMS_SECTIONS: TermsSection[] = [
  {
    heading: "Your account",
    body: [
      "Your account is for you alone. Keep your password private and use your real name and an email address you can receive mail at — meeting links and replies are sent there.",
      "MCPS may block an account that is misused (shared, used to impersonate someone, or used to disrupt the site). You can delete your own account at any time from Manage profile.",
    ],
  },
  {
    heading: "Appointments",
    body: [
      "An appointment is a 30-minute online meeting with an MCPS consultant. You suggest three times; the consultant approves one and sends the meeting link, or declines the request with a reason. A request is only booked once it shows as Approved in My profile.",
      "A request whose times all pass without an answer expires, and you can book again.",
    ],
  },
  {
    heading: "Events",
    body: [
      "Events are free webinars. One registration per person per event; the join link is sent to your account's email before it starts. Registration closes when the event starts or every seat is taken.",
    ],
  },
  {
    heading: "Learning Hub",
    body: [
      "Courses open only for people on the roster of an active MCPS project with their company. Some courses open after a session's attendance code is entered. Course materials belong to MCPS: use them for yourself and your team, but do not copy, republish or sell them.",
    ],
  },
  {
    heading: "Projects and billing",
    body: [
      "Project work follows the signed proposal letter with your company. Payments are made outside the site (for example by GCash, Maya or bank transfer); the site records the payment reference you submit, and MCPS confirms it.",
    ],
  },
  {
    heading: "Your information",
    body: [
      "MCPS keeps the details you give (name, email, country, company, bookings, registrations, course progress and messages) to provide these services, and does not sell them. See the Privacy page for more.",
    ],
  },
  {
    heading: "Liability",
    body: [
      "MCPS does its best to make its programs and content useful, but results depend on many things outside its control. MCPS is not liable for business decisions made on the strength of the site's content.",
    ],
  },
];

/* ─── This log-in's acceptance (browser side) ───────────────────────── */

export function hasAcceptedTerms(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie.split("; ").some((c) => c === `${TERMS_COOKIE}=1`);
}

/** Session cookie: it lasts until log-out or the browser closes. */
export function acceptTerms(): void {
  if (typeof document === "undefined") return;
  const secure = window.location.protocol === "https:" ? "; secure" : "";
  document.cookie = `${TERMS_COOKIE}=1; path=/; samesite=lax${secure}`;
}

export function forgetTermsAcceptance(): void {
  if (typeof document === "undefined") return;
  document.cookie = `${TERMS_COOKIE}=; path=/; max-age=0`;
}
