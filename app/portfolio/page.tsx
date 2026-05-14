import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/layout/PageHero";
import { Reveal, RevealStagger, RevealItem } from "@/components/ui/Reveal";
import { trustedLogos } from "@/data/portfolio";
import { engagements } from "@/data/engagements";
import { Marquee } from "@/components/ui/Marquee";
import { EngagementGallery } from "@/components/portfolio/EngagementGallery";
import { IconArrowRight, IconSparkle } from "@/components/icons/Icon";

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

      {/* Past engagements — documentary photo galleries */}
      <section className="container-x mt-20">
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="inline-flex items-center gap-2 text-[0.65rem] font-semibold uppercase tracking-[0.22em] text-maroon-800">
                <IconSparkle className="h-3 w-3" />
                See past engagements
              </p>
              <h2 className="mt-2 font-display text-display-md text-balance text-ink-900">
                In the room with our partners.
              </h2>
              <p className="mt-2 max-w-2xl text-sm text-ink-400">
                A documentary look at recent speakerships and training sessions —
                shared with each client's permission.
              </p>
            </div>
            <span className="rounded-full bg-maroon-50 px-3 py-1.5 text-[0.65rem] font-semibold uppercase tracking-[0.22em] text-maroon-800">
              {engagements.length} engagements · 2026
            </span>
          </div>
        </Reveal>

        <div className="mt-10">
          <EngagementGallery engagements={engagements} />
        </div>
      </section>

      {/* Logos */}
      <section className="container-x mt-20">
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
