import { Hero } from "@/components/home/Hero";
import { TrustedBy } from "@/components/home/TrustedBy";
import { ServicesPreview } from "@/components/home/ServicesPreview";
import { Testimonials } from "@/components/home/Testimonials";
import { NewsletterCTA } from "@/components/home/NewsletterCTA";
import { SectionDivider } from "@/components/ui/SectionDivider";

/**
 * Home. Since the client's revision of 9 November 2026 there is no Core
 * Values section (it is on About) and no featured-masterclass banner,
 * and every section is shorter.
 */
export default function HomePage() {
  return (
    <>
      <Hero />
      <TrustedBy />
      <SectionDivider label="What we do" />
      <ServicesPreview />
      <SectionDivider label="Voices from the work" />
      <Testimonials />
      <NewsletterCTA />
    </>
  );
}
