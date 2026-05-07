/**
 * Single source of truth for site metadata, navigation, and brand strings.
 * Touch this file to rename pages, add tabs, or change contact info — nothing else.
 */

export const site = {
  name: "MCPS Consulting",
  tagline: "Human-first HR & Organizational Development",
  description:
    "MCPS Consulting partners with leaders to build people-centered organizations through coaching, training, and OD programs led by Coach Tina Sioson.",
  url: "https://mcpsconsulting.com",
  founder: "Coach Tina Sioson",
  location: "Antipolo, Philippines",
  email: "hello@mcpsconsulting.com",
  phone: "+63 (2) 8000-0000",
  socials: {
    facebook: "https://facebook.com/coachtina",
    instagram: "https://instagram.com/coachtina",
    tiktok: "https://tiktok.com/@coachtina",
    youtube: "https://youtube.com/@coachtina",
    spotify: "https://open.spotify.com/show/coachtina",
    linkedin: "https://linkedin.com/in/coachtina",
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
  { label: "Services", href: "/services", description: "Coaching, training, OD" },
  { label: "Portfolio", href: "/portfolio", description: "Past engagements" },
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
    { label: "Free resources", href: "/learning-hub?tier=free" },
    { label: "Masterclasses", href: "/learning-hub?tier=premium" },
  ],
  Account: [
    { label: "Sign in", href: "/login" },
    { label: "Create account", href: "/register" },
    { label: "Book a call", href: "/schedule" },
    { label: "Help & support", href: "/contact" },
  ],
} as const;
