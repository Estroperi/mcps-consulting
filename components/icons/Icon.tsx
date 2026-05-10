import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Hand-built icon set for MCPS. Every icon shares one base so the stroke,
 * size, and color stay consistent across the site. Import named exports
 * (e.g. `import { IconCalendar } from "@/components/icons/Icon"`).
 *
 * Add a new icon by appending below — keep the 24×24 viewBox and the same
 * stroke conventions (1.6 width, round caps, no fill unless intentional).
 */

type IconProps = React.SVGProps<SVGSVGElement> & { title?: string };

function Base({
  children,
  className,
  title,
  ...rest
}: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={title ? "img" : "presentation"}
      aria-label={title}
      className={cn("shrink-0", className)}
      {...rest}
    >
      {title ? <title>{title}</title> : null}
      {children}
    </svg>
  );
}

/* ─── Brand mark (mirrors the official MCPS logo: maroon circle + wordmark) ── */
export function IconLogomark({ className, ...p }: IconProps) {
  return (
    <svg viewBox="0 0 40 40" className={cn("shrink-0", className)} {...p}>
      <defs>
        <radialGradient id="mcps-circle" cx="0.32" cy="0.32" r="0.95">
          <stop offset="0" stopColor="#a82742" />
          <stop offset="0.6" stopColor="#8b1e3f" />
          <stop offset="1" stopColor="#5a1322" />
        </radialGradient>
      </defs>
      <circle cx="20" cy="20" r="19" fill="url(#mcps-circle)" />
      <circle
        cx="20"
        cy="20"
        r="19"
        fill="none"
        stroke="#fdf6e3"
        strokeOpacity="0.10"
        strokeWidth="0.5"
      />
      <text
        x="20"
        y="22"
        textAnchor="middle"
        fill="#fdf6e3"
        fontFamily="Fraunces, Georgia, serif"
        fontSize="13"
        fontStyle="italic"
        fontWeight="500"
      >
        mcps
      </text>
      <text
        x="20"
        y="29"
        textAnchor="middle"
        fill="#fdf6e3"
        fontFamily="Inter, system-ui, sans-serif"
        fontSize="3"
        fontWeight="600"
        letterSpacing="1.4"
      >
        CONSULTING
      </text>
    </svg>
  );
}

/* ─── Navigation & UI ────────────────────────────────────────────────────── */
export const IconArrowRight = (p: IconProps) => (
  <Base {...p}><path d="M5 12h14M13 6l6 6-6 6" /></Base>
);
export const IconArrowUpRight = (p: IconProps) => (
  <Base {...p}><path d="M7 17 17 7M9 7h8v8" /></Base>
);
export const IconChevronDown = (p: IconProps) => (
  <Base {...p}><path d="m6 9 6 6 6-6" /></Base>
);
export const IconChevronLeft = (p: IconProps) => (
  <Base {...p}><path d="m15 18-6-6 6-6" /></Base>
);
export const IconChevronRight = (p: IconProps) => (
  <Base {...p}><path d="m9 18 6-6-6-6" /></Base>
);
export const IconClose = (p: IconProps) => (
  <Base {...p}><path d="M6 6l12 12M18 6 6 18" /></Base>
);
export const IconMenu = (p: IconProps) => (
  <Base {...p}><path d="M4 7h16M4 12h16M4 17h16" /></Base>
);
export const IconSearch = (p: IconProps) => (
  <Base {...p}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></Base>
);
export const IconCheck = (p: IconProps) => (
  <Base {...p}><path d="m5 12 5 5L20 7" /></Base>
);
export const IconPlus = (p: IconProps) => (
  <Base {...p}><path d="M12 5v14M5 12h14" /></Base>
);

/* ─── Brand & feature ────────────────────────────────────────────────────── */
export const IconSparkle = (p: IconProps) => (
  <Base {...p}>
    <path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6 8.4 8.4M15.6 15.6l2.8 2.8M5.6 18.4 8.4 15.6M15.6 8.4l2.8-2.8" />
  </Base>
);
export const IconCalendar = (p: IconProps) => (
  <Base {...p}>
    <rect x="3.5" y="5" width="17" height="15" rx="2.5" />
    <path d="M8 3v4M16 3v4M3.5 10h17" />
  </Base>
);
export const IconClock = (p: IconProps) => (
  <Base {...p}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></Base>
);
export const IconUsers = (p: IconProps) => (
  <Base {...p}>
    <path d="M16 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 17.5V19" />
    <circle cx="10" cy="8" r="3.5" />
    <path d="M20 19v-1a3 3 0 0 0-2.4-2.94M16.5 5a3 3 0 0 1 0 6" />
  </Base>
);
export const IconBriefcase = (p: IconProps) => (
  <Base {...p}>
    <rect x="3" y="7.5" width="18" height="12" rx="2" />
    <path d="M9 7.5V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.5M3 13h18" />
  </Base>
);
export const IconBookOpen = (p: IconProps) => (
  <Base {...p}>
    <path d="M3 5.5C5 4.7 7 4.5 9 5c1.5.4 2.5 1.2 3 2 .5-.8 1.5-1.6 3-2 2-.5 4-.3 6 .5v13c-2-.7-4-.9-6-.4-1.5.4-2.5 1.2-3 2-.5-.8-1.5-1.6-3-2-2-.5-4-.3-6 .4z" />
    <path d="M12 7v13" />
  </Base>
);
export const IconPlay = (p: IconProps) => (
  <Base {...p}><path d="M8 5.5v13l11-6.5z" /></Base>
);
export const IconStar = (p: IconProps) => (
  <Base {...p}>
    <path d="m12 3.6 2.7 5.5 6.1.9-4.4 4.3 1 6L12 17.5 6.6 20.3l1-6L3.2 10l6.1-.9z" />
  </Base>
);
export const IconHeart = (p: IconProps) => (
  <Base {...p}>
    <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />
  </Base>
);
export const IconLeaf = (p: IconProps) => (
  <Base {...p}>
    <path d="M5 19c0-8 6-14 15-14 0 9-6 15-15 15zM5 19l8-8" />
  </Base>
);
export const IconCompass = (p: IconProps) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="m15.5 8.5-2 5-5 2 2-5z" />
  </Base>
);
export const IconTarget = (p: IconProps) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="5" />
    <circle cx="12" cy="12" r="1.5" fill="currentColor" />
  </Base>
);
export const IconLightning = (p: IconProps) => (
  <Base {...p}><path d="M13 3 4 14h7l-1 7 9-11h-7z" /></Base>
);
export const IconShield = (p: IconProps) => (
  <Base {...p}><path d="M12 3 4 6v6c0 4.5 3.2 8.4 8 9 4.8-.6 8-4.5 8-9V6z" /></Base>
);

/* ─── Communication ──────────────────────────────────────────────────────── */
export const IconMail = (p: IconProps) => (
  <Base {...p}>
    <rect x="3" y="5.5" width="18" height="13" rx="2" />
    <path d="m3.5 7 8.5 6 8.5-6" />
  </Base>
);
export const IconPhone = (p: IconProps) => (
  <Base {...p}>
    <path d="M5 4h3l2 5-2.5 1.5a11 11 0 0 0 6 6L15 14l5 2v3a2 2 0 0 1-2 2A14 14 0 0 1 4 6a2 2 0 0 1 1-2z" />
  </Base>
);
export const IconChat = (p: IconProps) => (
  <Base {...p}>
    <path d="M4 5.5h16c.6 0 1 .4 1 1v9c0 .6-.4 1-1 1h-9l-4 3.5V16.5H4c-.6 0-1-.4-1-1v-9c0-.6.4-1 1-1z" />
    <circle cx="9" cy="11" r=".7" fill="currentColor" />
    <circle cx="12" cy="11" r=".7" fill="currentColor" />
    <circle cx="15" cy="11" r=".7" fill="currentColor" />
  </Base>
);
export const IconSend = (p: IconProps) => (
  <Base {...p}><path d="M4.5 11.5 20 4l-7.5 15.5-2-7z" /></Base>
);
export const IconLocation = (p: IconProps) => (
  <Base {...p}>
    <path d="M12 21s7-6 7-12a7 7 0 1 0-14 0c0 6 7 12 7 12z" />
    <circle cx="12" cy="9" r="2.5" />
  </Base>
);

/* ─── Socials (single-line, brand-neutral) ───────────────────────────────── */
export const IconFacebook = (p: IconProps) => (
  <Base {...p}><path d="M14 8.5h2V5h-2.4A3.6 3.6 0 0 0 10 8.6V11H8v3.5h2V21h3.5v-6.5H16L16.5 11H13.5V9c0-.3.2-.5.5-.5z" /></Base>
);
export const IconInstagram = (p: IconProps) => (
  <Base {...p}>
    <rect x="4" y="4" width="16" height="16" rx="4.5" />
    <circle cx="12" cy="12" r="3.5" />
    <circle cx="17" cy="7" r=".8" fill="currentColor" />
  </Base>
);
export const IconTiktok = (p: IconProps) => (
  <Base {...p}><path d="M14 4v9.5a3.5 3.5 0 1 1-3-3.46V13a1 1 0 1 0 1 1V4zM14 4c.4 2 2 3.5 4 3.7V10c-1.6 0-3-.6-4-1.5" /></Base>
);
export const IconYoutube = (p: IconProps) => (
  <Base {...p}>
    <rect x="3" y="6" width="18" height="12" rx="3" />
    <path d="m11 10 4 2-4 2z" fill="currentColor" />
  </Base>
);
export const IconSpotify = (p: IconProps) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M7.5 9.5c3-1 7-1 10.5 1M7.5 12.5c2.5-.7 6-.7 9 1M8 15.5c2-.5 5-.5 7.5.7" />
  </Base>
);
export const IconLinkedin = (p: IconProps) => (
  <Base {...p}>
    <rect x="4" y="4" width="16" height="16" rx="2" />
    <path d="M8 10v7M8 7.5v.01M12 17v-4a2 2 0 1 1 4 0v4M12 13v4" />
  </Base>
);
