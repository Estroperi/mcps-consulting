import type { Metadata } from "next";
import { PageHero } from "@/components/layout/PageHero";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <>
      <PageHero
        eyebrow="Privacy"
        title={<>How we handle <span className="italic font-light gradient-text">your data</span>.</>}
        description="A plain-language summary of what we collect, why, and how to opt out."
      />

      <section className="container-x pb-24">
        <div className="mx-auto max-w-3xl space-y-6 text-pretty text-ink-900">
          <h2 className="font-display text-2xl">What we collect</h2>
          <p className="text-ink-400">
            Only what's needed to deliver the service: your name and email when you book a
            session, subscribe to the newsletter, or send a contact form. If you sign in,
            we store an account record (handled by Supabase Auth).
          </p>

          <h2 className="font-display text-2xl">What we don't do</h2>
          <p className="text-ink-400">
            We don't sell or share your information with third parties for advertising. We
            don't track you across other websites. We don't send marketing emails you didn't
            opt into.
          </p>

          <h2 className="font-display text-2xl">How long we keep it</h2>
          <p className="text-ink-400">
            Booking and contact records are kept while the engagement is active and for a
            reasonable period afterwards (typically 24 months) for legal and historical
            reference. Newsletter subscriptions are kept until you unsubscribe.
          </p>

          <h2 className="font-display text-2xl">Opting out</h2>
          <p className="text-ink-400">
            Email <a className="text-maroon-800 underline-grow" href={`mailto:${site.email}`}>{site.email}</a> any time
            to request deletion, or delete your account yourself from My profile → Manage profile. Newsletters have one-click unsubscribe in the footer.
          </p>

          <p className="pt-6 text-xs uppercase tracking-[0.22em] text-ink-400">
            Last updated: April 2026
          </p>
        </div>
      </section>
    </>
  );
}
