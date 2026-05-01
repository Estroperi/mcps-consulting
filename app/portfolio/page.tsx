import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/layout/PageHero";
import { Reveal, RevealStagger, RevealItem } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { engagements, trustedLogos } from "@/data/portfolio";
import { Marquee } from "@/components/ui/Marquee";
import { IconArrowRight, IconBriefcase, IconStar } from "@/components/icons/Icon";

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

      {/* Engagement cards */}
      <section className="container-x py-24 md:py-32">
        <SectionHeading eyebrow="Case studies" title="Engagements at a glance." />
        <RevealStagger className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {engagements.map((e) => (
            <RevealItem key={`${e.client}-${e.year}`} className="card card-hover h-full p-7">
              <div className="flex items-center gap-3">
                <div className="grid h-11 w-11 place-items-center rounded-2xl bg-maroon-50 text-maroon-800">
                  <IconBriefcase className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-display text-lg text-ink-900">{e.client}</p>
                  <p className="text-xs uppercase tracking-[0.18em] text-ink-400">
                    {e.industry} · {e.year}
                  </p>
                </div>
              </div>

              <p className="mt-6 text-pretty text-sm text-ink-900">{e.scope}</p>

              <div className="mt-5 flex items-start gap-2 rounded-2xl bg-cream-100/60 p-4 text-sm text-maroon-900">
                <IconStar className="mt-0.5 h-4 w-4 shrink-0 text-gold-500" />
                <span>{e.outcome}</span>
              </div>

              {e.size ? (
                <p className="mt-4 text-xs uppercase tracking-[0.22em] text-ink-400">
                  Scale · {e.size}
                </p>
              ) : null}
            </RevealItem>
          ))}
        </RevealStagger>
      </section>

      {/* CTA */}
      <section className="container-x pb-24">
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
