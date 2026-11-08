import type { Metadata } from "next";
import { PageHero } from "@/components/layout/PageHero";
import { TERMS_SECTIONS, TERMS_UPDATED } from "@/lib/terms";

export const metadata: Metadata = { title: "Terms and Conditions" };

/**
 * The same terms a customer accepts at every log-in (components/account/
 * TermsGate.tsx), for anyone sent a link to them. No longer linked from
 * the footer (client, 9 November 2026).
 */
export default function TermsPage() {
  return (
    <>
      <PageHero title="Terms and Conditions" />

      <section className="container-x pb-16">
        <div className="mx-auto max-w-3xl space-y-6 text-justify text-ink-900">
          {TERMS_SECTIONS.map((s) => (
            <div key={s.heading}>
              <h2 className="font-display text-2xl">{s.heading}</h2>
              {s.body.map((p, i) => (
                <p key={i} className="mt-2 text-ink-400">
                  {p}
                </p>
              ))}
            </div>
          ))}
          <p className="pt-4 text-xs uppercase tracking-[0.22em] text-ink-400">
            Last updated: {TERMS_UPDATED}
          </p>
        </div>
      </section>
    </>
  );
}
