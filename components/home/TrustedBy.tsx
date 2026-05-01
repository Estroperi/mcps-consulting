import { Marquee } from "@/components/ui/Marquee";
import { Reveal } from "@/components/ui/Reveal";
import { trustedLogos } from "@/data/portfolio";

/**
 * Logo bar — uses typographic "wordmarks" instead of bitmap logos
 * so it stays crisp without bloated assets.
 */
export function TrustedBy() {
  return (
    <section className="relative isolate border-y border-ink-900/5 bg-blush-50/50 py-14 backdrop-blur">
      <div className="container-x">
        <Reveal>
          <p className="text-center text-xs font-medium uppercase tracking-[0.32em] text-ink-400">
            Trusted by teams across the Philippines & beyond
          </p>
        </Reveal>
        <div className="mt-10">
          <Marquee>
            {trustedLogos.map((name) => (
              <span
                key={name}
                className="font-display text-3xl font-light tracking-tight text-ink-700/70 transition-colors hover:text-maroon-800"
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
