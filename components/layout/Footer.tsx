import Link from "next/link";
import { footerNav, site } from "@/lib/site";
import {
  IconLogomark,
  IconFacebook,
  IconInstagram,
  IconTiktok,
  IconYoutube,
  IconSpotify,
  IconLinkedin,
  IconArrowUpRight,
  IconLocation,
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

export function Footer() {
  return (
    <footer className="relative isolate mt-32 overflow-hidden bg-maroon-900 text-cream-50">
      <div className="absolute inset-0 -z-10 opacity-30 [background:radial-gradient(circle_at_20%_20%,#a82742_0,transparent_55%),radial-gradient(circle_at_80%_80%,#c08a30_0,transparent_55%)]" />
      <div className="absolute inset-0 -z-10 bg-grain opacity-40" />

      <div className="container-x py-20">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <Link href="/" className="inline-flex items-center gap-3">
              <IconLogomark className="h-10 w-10" />
              <div className="leading-none">
                <p className="font-display text-2xl font-semibold tracking-tight">
                  MCPS Consulting
                </p>
                <p className="mt-1 text-xs uppercase tracking-[0.22em] text-cream-100/70">
                  HR · OD · Coaching
                </p>
              </div>
            </Link>

            <p className="mt-6 max-w-md text-cream-100/80">
              MCPS Human Resource Consulting Services — a trusted partner in
              Human Capital Transformation. Coaching, leadership development,
              change readiness, and culture work, all from Manila.
            </p>
            <p className="mt-6 font-script text-3xl text-gold-400/90 -rotate-3">
              made for courageous &amp;{" "}
              <span className="italic">purposeful solutions</span>
            </p>

            <div className="mt-8 flex flex-col gap-3 text-sm text-cream-100/80">
              <span className="inline-flex items-center gap-2">
                <IconLocation className="h-4 w-4 text-gold-400" />
                {site.location}
              </span>
              <a
                className="inline-flex items-center gap-2 underline-grow"
                href={`mailto:${site.email}`}
              >
                <IconMail className="h-4 w-4 text-gold-400" />
                {site.email}
              </a>
              <a
                className="inline-flex items-center gap-2 underline-grow"
                href={`tel:${site.phone.replace(/\s/g, "")}`}
              >
                <IconPhone className="h-4 w-4 text-gold-400" />
                {site.phone}
              </a>
            </div>

            <ul className="mt-10 flex items-center gap-2">
              {socials.map(({ href, Icon, label }) => (
                <li key={label}>
                  <Link
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={label}
                    className="grid h-10 w-10 place-items-center rounded-full border border-cream-50/15 text-cream-50/80 transition-all hover:bg-cream-50 hover:text-maroon-900"
                  >
                    <Icon className="h-5 w-5" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="grid gap-10 sm:grid-cols-3 lg:col-span-7">
            {(Object.entries(footerNav) as [string, ReadonlyArray<{ label: string; href: string }>][]).map(
              ([heading, items]) => (
                <div key={heading}>
                  <h3 className="text-xs font-semibold uppercase tracking-[0.22em] text-gold-400">
                    {heading}
                  </h3>
                  <ul className="mt-5 space-y-3">
                    {items.map((item) => (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          className="group inline-flex items-center gap-1.5 text-cream-100/80 transition-colors hover:text-cream-50"
                        >
                          <span className="underline-grow">{item.label}</span>
                          <IconArrowUpRight className="h-4 w-4 opacity-0 transition-all group-hover:opacity-100" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ),
            )}
          </div>
        </div>

        <div className="mt-16 flex flex-col items-start gap-4 border-t border-cream-50/10 pt-8 text-xs text-cream-100/60 md:flex-row md:items-center md:justify-between">
          <p>
            © {new Date().getFullYear()} {site.name}. Crafted with care in {site.location}.
          </p>
          <div className="flex items-center gap-6">
            <Link href="/privacy" className="underline-grow">Privacy</Link>
            <Link href="/terms" className="underline-grow">Terms</Link>
            <span className="hidden md:inline">Built with Next.js · Supabase · Framer Motion</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
