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

/** A section: an opening line or two, an optional list, closing lines. */
export type TermsSection = {
  heading: string;
  body?: string[];
  list?: string[];
  after?: string[];
};

/** Under the title, on the log-in screen and on /terms (client, 25 November 2026). */
export const TERMS_SUBTITLE = "Please read it before you continue.";

/** Opens the text, before the numbered sections. */
export const TERMS_INTRO =
  "At MCPS Consulting, we value your privacy and keep your personal information safe. These terms explain what information we collect, how we use it, how we protect it, and the few rules for using our website.";

/** Closes the text. */
export const TERMS_CLOSING =
  "By pressing “I accept”, you confirm that you have read and understood these Terms and Conditions.";

/*
 * The client's own text (revision of 25 November 2026), in plain words,
 * checked against what the system really does:
 *  - "Login history" became the last log-in time: that is all the system
 *    keeps, and only MCPS staff can see it — customers have no login
 *    history page.
 *  - "Payment providers" became a line saying payments happen in the
 *    customer's own GCash, Maya or bank app: the site never sends them
 *    anyone's details.
 *  - A short "Using our website" section keeps the rules the old terms
 *    had (appointments, events, courses, payments, blocked accounts).
 */
export const TERMS_SECTIONS: TermsSection[] = [
  {
    heading: "Information we collect",
    body: ["When you use our website, we may collect:"],
    list: [
      "Personal details: your name, email address, country and company.",
      "Account details: your email and password. Your password is stored scrambled, so no one at MCPS can read it.",
      "Log-in record: the date and time you last logged in.",
      "Service records: your appointment requests, event registrations, course progress and project information.",
      "Payment details: your invoices, the payment records from Xendit or our accountant, and your receipts.",
      "Messages and feedback: inquiries, comments and other messages you send through our website.",
    ],
  },
  {
    heading: "How we use your information",
    body: ["We use your information to:"],
    list: [
      "Create and manage your account.",
      "Handle your appointment requests and give you the meeting link.",
      "Register you for events and send you the webinar details.",
      "Open your courses and keep track of your progress.",
      "Record your payments and issue your receipts.",
      "Answer your inquiries and read your feedback.",
      "Keep your account and our website secure.",
    ],
  },
  {
    heading: "Keeping your account safe",
    body: [
      "We keep the date and time of your last log-in to help protect your account. Only authorized MCPS staff can see it, and only when checking a security concern.",
      "Keep your password private and don't share your account with anyone.",
    ],
  },
  {
    heading: "Sharing your information",
    body: [
      "MCPS Consulting does not sell your personal information. We only use trusted services that run our website, such as the service that hosts our website and database and the email service that sends your account emails.",
      "When you pay by GCash, Maya or your bank, the payment happens in their app, under their own privacy policy. Our website does not send them your details.",
    ],
  },
  {
    heading: "How we protect and keep your information",
    body: [
      "We take reasonable steps to protect your information from unauthorized access, misuse or disclosure. Only authorized MCPS staff can see customer records.",
      "We keep your information only as long as we need it for our work and as the law requires.",
    ],
  },
  {
    heading: "Your privacy rights",
    body: [
      "You can ask to see your personal information, ask us to correct it, or raise a concern about how we use it. You can also ask us to remove or block your information when the law allows it, and you can delete your account at any time from Manage Profile.",
      "MCPS Consulting handles personal information in line with the Data Privacy Act of 2012 (Republic Act No. 10173).",
    ],
  },
  {
    heading: "Using our website",
    list: [
      "An appointment is a 30-minute online meeting. It is only booked once it shows as Approved in My Profile.",
      "Events are free webinars, with one registration per person.",
      "Courses are for you and your team only. Please don't copy, share or sell the materials.",
      "Pay invoices online through Xendit, or in cash or by bank deposit to our accountant, who gives you an official receipt.",
      "MCPS may block an account that is shared, used to pretend to be someone else, or used to disrupt the website.",
    ],
  },
  {
    heading: "Changes to these terms",
    body: [
      "We may update these terms when needed. Any changes will be posted on our website with the new date.",
    ],
  },
  {
    heading: "Contact us",
    body: [
      "For questions or concerns about your personal information and privacy, contact MCPS Consulting through the Contact page of our website.",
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

/**
 * Set by the log-in form once it knows a customer has just logged in, so
 * the terms open on the first frame of the next page instead of after
 * that page has asked the server who is signed in (the delay people saw).
 */
export function markTermsDue(): void {
  if (typeof document === "undefined") return;
  const secure = window.location.protocol === "https:" ? "; secure" : "";
  document.cookie = `${TERMS_COOKIE}=0; path=/; samesite=lax${secure}`;
}

export function termsDue(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie.split("; ").some((c) => c === `${TERMS_COOKIE}=0`);
}

export function forgetTermsAcceptance(): void {
  if (typeof document === "undefined") return;
  document.cookie = `${TERMS_COOKIE}=; path=/; max-age=0`;
}
