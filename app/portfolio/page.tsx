import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/layout/PageHero";
import { Reveal, RevealStagger, RevealItem } from "@/components/ui/Reveal";
import { trustedLogos } from "@/data/portfolio";
import { Marquee } from "@/components/ui/Marquee";
import { IconArrowRight } from "@/components/icons/Icon";

export const metadata: Metadata = {
  title: "Portfolio",
  description:
    "A selection of MCPS Consulting engagements across banking, telecom, real estate, pharmaceuticals, and education in the Philippines.",
};

const stats = [
  { value: "200+", label: "Leaders coached" },
  { value: "48", label: "Organizations served" },
  { value: "12", label: "Industries" },
  { value: "94%", label: "Repeat client rate" },
];

export default function PortfolioPage() {
  return (
    <>
      <PageHero
        eyebrow="Portfolio"
        title={
          <>
            The work we're <span className="italic font-light gradient-text">proudest</span> of.
          </>
        }
        description="A small slice of the engagements that have shaped our practice. Confidentiality matters — outcomes shared here are with each client's permission."
      />

      {/* Stats */}
      <section className="container-x">
        <RevealStagger className="grid grid-cols-2 gap-px overflow-hidden rounded-3xl bg-ink-900/5 md:grid-cols-4">
          {stats.map((s) => (
            <RevealItem key={s.label} className="bg-cream-50 p-8 text-center">
              <p className="font-display text-4xl text-maroon-800">{s.value}</p>
              <p className="mt-1 text-xs uppercase tracking-[0.22em] text-ink-400">{s.label}</p>
            </RevealItem>
          ))}
        </RevealStagger>
      </section>

      {/* Logos */}
      <section className="container-x mt-16">
        <Reveal>
          <p className="text-center text-xs font-medium uppercase tracking-[0.32em] text-ink-400">
            Selected clients
          </p>
        </Reveal>
        <div className="mt-10">
          <Marquee>
            {trustedLogos.map((name) => (
              <span
                key={name}
                className="font-display text-3xl font-light tracking-tight text-ink-700/70 hover:text-maroon-800"
              >
                {name}
              </span>
            ))}
          </Marquee>
        </div>
      </section>

      {/* CTA */}
      <section className="container-x py-24">
        <Reveal>
          <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-gradient-brand p-10 text-cream-50 md:flex-row md:items-center md:p-14">
            <div>
              <h3 className="font-display text-3xl">
                Want a deeper write-up of any engagement?
              </h3>
              <p className="mt-2 text-cream-100/85">
                We share full case studies under NDA on request. Tell us what you're solving for.
              </p>
            </div>
            <Link
              href="/contact"
              className="inline-flex items-center gap-2 rounded-full bg-cream-50 px-6 py-3 text-sm font-medium text-maroon-900 transition hover:-translate-y-0.5"
            >
              Request case studies <IconArrowRight />
            </Link>
          </div>
        </Reveal>
      </section>
    </>
  );
}
