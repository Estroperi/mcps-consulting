/**
 * Single source of truth for site metadata, navigation, and brand strings.
 * Touch this file to rename pages, add tabs, or change contact info — nothing else.
 */

export const site = {
  name: "MCPS Consulting",
  legalName: "MCPS Human Resource Consulting Services",
  tagline: "Made for Courageous and Purposeful Solutions",
  belief: "Leadership begins with self-awareness, authenticity, and courage.",
  description:
    "MCPS Consulting partners with leaders and organizations to thrive amid change through coaching, leadership development, change readiness, and culture transformation. Founded by Coach Tina Sioson, ICF Credentialed Coach and President of ICF Philippines.",
  // The live site. mcpsconsulting.com is a different company (supply chain
  // consulting), so it must never appear as this site's address.
  url: "https://mcps-consulting.vercel.app",
  founder: "Coach Tina Sioson",
  founderTitle: "Leadership Coach & Human Capital Consultant · President, ICF Philippines",
  location: "Manila, Philippines",
  email: "macristinasioson@gmail.com",
  phone: "+63 917 818 0802",
  socials: {
    facebook: "https://facebook.com/asktinasioson",
    instagram: "https://instagram.com/asktinasioson",
    tiktok: "https://tiktok.com/@asktinasioson",
    youtube: "https://youtube.com/@asktinasioson",
    spotify: "https://open.spotify.com/show/asktinasioson",
    linkedin: "https://linkedin.com/in/tinasioson",
  },
} as const;

/**
 * What has to appear on an invoice for it to be a real document.
 *
 * Left blank on purpose. A TIN, a registered address and a bank account
 * are facts about the business — inventing plausible-looking ones would
 * produce a document that reads as genuine and isn't, which is worse
 * than an obviously incomplete one. The invoice renders a visible
 * "not set" marker for anything still empty here, so it can't go out
 * looking finished when it isn't.
 *
 * Fill these in from the BIR Certificate of Registration (Form 2303)
 * and the company's bank details.
 */
export const billing = {
  /** Registered business address, as printed on the COR. */
  address: "",
  /** BIR Taxpayer Identification Number, e.g. 123-456-789-000. */
  tin: "",
  /** Landline or mobile printed on the invoice. */
  phone: site.phone,
  email: site.email,
  /**
   * VAT registration. 12% is the standard Philippine rate and the usual
   * setup for a firm billing corporate clients — they need the input
   * VAT credit. Set `vatRegistered` false for a non-VAT / percentage-tax
   * business; existing invoices keep whatever rate they were issued at
   * either way.
   */
  vatRegistered: true,
  vatRate: 0.12,
  /** Default terms, in days, when an invoice doesn't say otherwise. */
  paymentTermsDays: 30,
  bank: {
    name: "",
    accountName: "",
    accountNumber: "",
  },
  /**
   * Where customers send an invoice payment (the pay sheet on My Profile →
   * Project and Billing). The site is not connected to a gateway: the
   * customer sends the money in the GCash or Maya app, then enters the
   * reference number, which records the payment against the invoice.
   *
   * number       the mobile number registered to the wallet. Defaults to
   *              MCPS's published business number; confirm it is the
   *              wallet that should receive client payments.
   * accountName  the name the app shows on the recipient's account, so the
   *              customer can check it before sending. Left blank until
   *              confirmed — an invented name would read as genuine.
   * qr           a path under /public to the wallet's own QR image (e.g.
   *              "/payments/gcash-qr.png"), shown when set. Empty = no QR.
   */
  wallets: {
    gcash: { number: "0917 818 0802", accountName: "", qr: "" },
    maya: { number: "0917 818 0802", accountName: "", qr: "" },
  },
} as const;

/** True when the invoice document still has blanks the owner must fill. */
export function billingIncomplete(): string[] {
  const missing: string[] = [];
  if (!billing.address) missing.push("registered address");
  if (!billing.tin) missing.push("TIN");
  if (!billing.bank.name) missing.push("bank name");
  if (!billing.bank.accountName) missing.push("bank account name");
  if (!billing.bank.accountNumber) missing.push("bank account number");
  return missing;
}

export type NavItem = {
  label: string;
  href: string;
  description?: string;
  /** Shown only to a signed-in customer (client, 9 November 2026: the
   *  events and appointment pages are not for public viewing). */
  membersOnly?: boolean;
};

export const primaryNav: NavItem[] = [
  { label: "Home", href: "/" },
  { label: "About", href: "/about", description: "Our story & people" },
  { label: "Services", href: "/services", description: "Coaching, OD, culture work" },
  // Public again since the client's revision of 17 November 2026 (it was
  // members-only from 9 November). Registering still needs an account.
  { label: "Events", href: "/events", description: "Free webinars" },
  { label: "Newsletter", href: "/newsletter", description: "Articles & insights" },
  { label: "Appointment", href: "/schedule", description: "Book a session", membersOnly: true },
  { label: "Contact", href: "/contact" },
  // No Learning Hub here since the client's list of 7 October 2026: it is
  // in My profile, for the customers whose company's project shares it.
];

/**
 * The account screens: logging in, registering, and resetting a password.
 * Each is one task, so they show no navigation bar, footer or chat bubble
 * (client, 10 November 2026: "no navigation bar when log in").
 */
export const AUTH_PATHS = ["/login", "/register", "/forgot-password", "/reset-password"] as const;

export function isAuthPath(pathname: string | null | undefined): boolean {
  return !!pathname && (AUTH_PATHS as readonly string[]).includes(pathname);
}

/** The tabs a visitor sees: Events and Appointment only once signed in. */
export function navFor(signedIn: boolean): NavItem[] {
  return primaryNav.filter((item) => signedIn || !item.membersOnly);
}

/** The footer's one row of links (client, 9 November 2026: a small
 *  footer, no Terms link). Events and Appointment are in the top bar
 *  once signed in; the terms are accepted at every log-in instead. */
export const footerNav: NavItem[] = [
  { label: "About", href: "/about" },
  { label: "Services", href: "/services" },
  { label: "Portfolio", href: "/portfolio" },
  { label: "Newsletter", href: "/newsletter" },
  { label: "Contact", href: "/contact" },
  { label: "Privacy", href: "/privacy" },
];

/**
 * Where links in Supabase's emails (confirm account, reset password)
 * send people. On a laptop it is that laptop; anywhere else it is the
 * one public address, so a link asked for from a preview or other
 * Vercel address still lands on a page Supabase allows and people can
 * reach. Supabase must list it under Authentication, URL Configuration.
 */
export function authLinkOrigin(): string {
  if (typeof window === "undefined") return site.url;
  const h = window.location.hostname;
  return h === "localhost" || h === "127.0.0.1" ? window.location.origin : site.url;
}
