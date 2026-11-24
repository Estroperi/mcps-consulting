import type { Metadata } from "next";
import { PageHero } from "@/components/layout/PageHero";
import { TermsText } from "@/components/account/TermsText";
import { TERMS_SUBTITLE } from "@/lib/terms";

export const metadata: Metadata = { title: "Terms and Conditions" };

/**
 * The same terms a customer accepts at every log-in (components/account/
 * TermsGate.tsx), for anyone sent a link to them. No longer linked from
 * the footer (client, 9 November 2026).
 */
export default function TermsPage() {
  return (
    <>
      <PageHero title="Terms and conditions" />

      <section className="container-x pb-16">
        <div className="mx-auto max-w-3xl">
          <p className="mb-6 font-semibold text-ink-900">{TERMS_SUBTITLE}</p>
          <TermsText size="base" />
        </div>
      </section>
    </>
  );
}
