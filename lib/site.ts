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
  url: "https://mcpsconsulting.com",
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

export type NavItem = {
  label: string;
  href: string;
  description?: string;
};

export const primaryNav: NavItem[] = [
  { label: "Home", href: "/" },
  { label: "About", href: "/about", description: "Our story & people" },
  { label: "Services", href: "/services", description: "Coaching, OD, culture work" },
  { label: "Events", href: "/events", description: "Webinars & workshops" },
  { label: "Newsletter", href: "/newsletter", description: "Articles & insights" },
  { label: "Schedule", href: "/schedule", description: "Book a session" },
  { label: "Contact", href: "/contact" },
  { label: "Learning Hub", href: "/learning-hub", description: "Courses & masterclasses" },
];

export const footerNav = {
  Explore: [
    { label: "About", href: "/about" },
    { label: "Services", href: "/services" },
    { label: "Portfolio", href: "/portfolio" },
    { label: "Contact", href: "/contact" },
  ],
  Learn: [
    { label: "Learning Hub", href: "/learning-hub" },
    { label: "Newsletter", href: "/newsletter" },
    { label: "Events", href: "/events" },
    { label: "Free resources", href: "/learning-hub?tier=free" },
  ],
  Account: [
    { label: "Sign in", href: "/login" },
    { label: "Create account", href: "/register" },
    { label: "Book a call", href: "/schedule" },
    { label: "Help & support", href: "/contact" },
  ],
} as const;
