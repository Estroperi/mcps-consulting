import Link from "next/link";
import { footerNav, site } from "@/lib/site";
import {
  IconFacebook,
  IconInstagram,
  IconTiktok,
  IconYoutube,
  IconSpotify,
  IconLinkedin,
  IconMail,
  IconPhone,
} from "@/components/icons/Icon";

const socials = [
  { href: site.socials.facebook, Icon: IconFacebook, label: "Facebook" },
  { href: site.socials.instagram, Icon: IconInstagram, label: "Instagram" },
  { href: site.socials.tiktok, Icon: IconTiktok, label: "TikTok" },
  { href: site.socials.youtube, Icon: IconYoutube, label: "YouTube" },
  { href: site.socials.spotify, Icon: IconSpotify, label: "Spotify" },
  { href: site.socials.linkedin, Icon: IconLinkedin, label: "LinkedIn" },
];

/**
 * A small footer (client, 9 November 2026): the name, one row of links,
 * how to reach MCPS and the socials. The company blurb, the tagline, the
 * "Built with…" credit and the Terms link are gone — the terms are now
 * accepted at every customer log-in (components/account/TermsGate.tsx).
 */
export function Footer() {
  return (
    <footer className="relative isolate mt-16 overflow-hidden bg-maroon-900 text-cream-50">
      <div className="absolute inset-0 -z-10 opacity-30 [background:radial-gradient(circle_at_20%_20%,#a82742_0,transparent_55%),radial-gradient(circle_at_80%_80%,#c08a30_0,transparent_55%)]" />

      <div className="container-x py-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <Link href="/" className="shrink-0">
            <p className="font-display text-xl font-semibold tracking-tight">{site.name}</p>
            <p className="mt-0.5 text-[0.65rem] uppercase tracking-[0.22em] text-cream-100/70">
              HR · OD · Coaching
            </p>
          </Link>

          <nav aria-label="Footer">
            <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
              {footerNav.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="text-cream-100/80 transition-colors hover:text-cream-50"
                  >
                    <span className="underline-grow">{item.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <ul className="flex items-center gap-1.5">
            {socials.map(({ href, Icon, label }) => (
              <li key={label}>
                <Link
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={label}
                  className="grid h-8 w-8 place-items-center rounded-full border border-cream-50/15 text-cream-50/80 transition-all hover:bg-cream-50 hover:text-maroon-900"
                >
                  <Icon className="h-4 w-4" />
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-6 flex flex-col gap-3 border-t border-cream-50/10 pt-5 text-xs text-cream-100/65 md:flex-row md:items-center md:justify-between">
          <p>
            © {new Date().getFullYear()} {site.name} · {site.location}
          </p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <a className="inline-flex items-center gap-1.5 hover:text-cream-50" href={`mailto:${site.email}`}>
              <IconMail className="h-3.5 w-3.5 text-gold-400" />
              {site.email}
            </a>
            <a
              className="inline-flex items-center gap-1.5 hover:text-cream-50"
              href={`tel:${site.phone.replace(/\s/g, "")}`}
            >
              <IconPhone className="h-3.5 w-3.5 text-gold-400" />
              {site.phone}
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
