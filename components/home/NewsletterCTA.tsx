import Link from "next/link";
import { Reveal } from "@/components/ui/Reveal";
import { IconArrowRight, IconSparkle } from "@/components/icons/Icon";

/**
 * Field Notes promo band.
 *
 * Email capture was removed — the platform no longer collects addresses
 * from the public site, so this points at the archive instead of asking
 * for a subscription. Nothing here is a form any more, which is why the
 * component is no longer a client component.
 */
export function NewsletterCTA() {
  return (
    <section id="newsletter" className="container-x py-28 md:py-36 scroll-mt-32">
      <Reveal>
        <div className="relative overflow-hidden rounded-[2rem] border border-maroon-700/15 bg-bone-50 px-10 py-16 shadow-warm-glow md:px-20 md:py-20">
          <div
            aria-hidden
            className="pointer-events-none absolute -right-32 -top-20 h-72 w-72 rounded-full bg-maroon-700/10 blur-3xl"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -left-24 bottom-0 h-64 w-64 rounded-full bg-gold-400/15 blur-3xl"
          />

          <div className="grid items-center gap-10 md:grid-cols-2">
            <div>
              <span className="chip">
                <IconSparkle className="h-3 w-3" /> Field Notes
              </span>
              <h2 className="mt-4 text-display-md text-balance text-ink-900">
                Quiet ideas on leading <span className="italic font-light gradient-text">people</span>, well.
              </h2>
              <p className="mt-4 text-pretty text-ink-400">
                Every other Friday, a short note from Coach Tina — what we're seeing
                in engagements, what's working, and the questions we keep returning to.
                No fluff, and nothing to sign up for.
              </p>
            </div>

            <div className="flex flex-col items-start gap-3 md:items-end">
              <Link href="/newsletter" className="btn-primary group">
                Read Field Notes
                <IconArrowRight className="transition-transform group-hover:translate-x-0.5" />
              </Link>
              <p className="text-xs text-ink-400">
                Free to read. No email required.
              </p>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
