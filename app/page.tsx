import { Hero } from "@/components/home/Hero";
import { TrustedBy } from "@/components/home/TrustedBy";
import { ServicesPreview } from "@/components/home/ServicesPreview";
import { Approach } from "@/components/home/Approach";
import { FeaturedCourse } from "@/components/home/FeaturedCourse";
import { Testimonials } from "@/components/home/Testimonials";
import { NewsletterCTA } from "@/components/home/NewsletterCTA";
import { SectionDivider } from "@/components/ui/SectionDivider";

export default function HomePage() {
  return (
    <>
      <Hero />
      <TrustedBy />
      <SectionDivider label="What we do" />
      <ServicesPreview />
      <Approach />
      <SectionDivider label="Voices from the work" />
      <FeaturedCourse />
      <Testimonials />
      <NewsletterCTA />
    </>
  );
}
