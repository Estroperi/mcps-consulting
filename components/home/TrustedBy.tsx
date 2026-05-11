import { Marquee } from "@/components/ui/Marquee";
import { Reveal } from "@/components/ui/Reveal";
import { trustedLogos } from "@/data/portfolio";

/**
 * Logo bar — uses typographic "wordmarks" instead of bitmap logos
 * so it stays crisp without bloated assets.
 */
export function TrustedBy() {
  return (
    <section className="relative isolate border-y border-ink-900/5 bg-blush-50/50 py-16 backdrop-blur md:py-20">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-r from-transparent via-gold-400/8 to-transparent"
      />
      <div className="container-x">
        <Reveal>
          <div className="flex items-center justify-center gap-4 text-ink-400">
            <span className="glyph-diamond" />
            <p className="text-center text-xs font-medium uppercase tracking-[0.32em]">
              Trusted by teams across the Philippines &amp; beyond
            </p>
            <span className="glyph-diamond" />
          </div>
        </Reveal>
        <div className="mt-10 mask-fade-r">
          <Marquee>
            {trustedLogos.map((name) => (
              <span
                key={name}
                className="font-display text-3xl font-light tracking-tight text-ink-700/70 transition-colors hover:text-maroon-800 md:text-4xl"
              >
                {name}
              </span>
            ))}
          </Marquee>
        </div>
      </div>
    </section>
  );
}
