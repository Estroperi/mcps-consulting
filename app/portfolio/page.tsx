import type { Metadata } from "next";
import { PageHero } from "@/components/layout/PageHero";
import { Reveal } from "@/components/ui/Reveal";
import { trustedLogos } from "@/data/portfolio";
import { engagements } from "@/data/engagements";
import { Marquee } from "@/components/ui/Marquee";
import { EngagementGallery } from "@/components/portfolio/EngagementGallery";
import { IconSparkle } from "@/components/icons/Icon";

export const metadata: Metadata = {
  title: "Portfolio",
  description:
    "A selection of MCPS Consulting engagements across banking, telecom, real estate, pharmaceuticals, and education in the Philippines.",
};

export default function PortfolioPage() {
  return (
    <>
      <PageHero title="Portfolio." />

      {/* Past engagements — documentary photo galleries */}
      <section className="container-x mt-10">
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="inline-flex items-center gap-2 text-[0.72rem] font-semibold uppercase tracking-[0.1em] text-maroon-800">
                <IconSparkle className="h-3 w-3" />
                See past engagements
              </p>
              <h2 className="mt-2 font-display text-display-md text-balance text-ink-900">
                In the room with our partners.
              </h2>
            </div>
            <span className="rounded-full bg-maroon-50 px-3 py-1.5 text-[0.72rem] font-semibold uppercase tracking-[0.1em] text-maroon-800">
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
          <p className="text-center text-xs font-medium uppercase tracking-[0.08em] text-ink-400">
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

      {/* The "request case studies" banner that used to close this page
          was removed on the client's instruction; the logos are the end
          of the page now, with room below them before the footer. */}
      <div className="pb-24" aria-hidden />
    </>
  );
}
