import type { Metadata } from "next";
import { PageHero } from "@/components/layout/PageHero";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Privacy" };

const H2 = "font-display text-2xl text-ink-900";
const P = "text-ink-700";

export default function PrivacyPage() {
  return (
    <>
      <PageHero
        eyebrow="Privacy"
        title={<>How we handle <span className="italic font-light gradient-text">your data</span>.</>}
        description="What we collect, who handles it, how AI is used, and your rights under the Data Privacy Act of 2012."
      />

      <section className="container-x pb-24">
        <div className="mx-auto max-w-3xl space-y-6 text-pretty">
          <h2 className={H2}>What we collect</h2>
          <ul className={`list-disc space-y-1 pl-5 ${P}`}>
            <li>Your account: name, email, phone, organization and password (stored scrambled, never readable).</li>
            <li>Bookings, contact forms and newsletter sign-ups.</li>
            <li>For clients: contracts, meeting notes, session records, invoices and payments.</li>
            <li>For learners: course progress, certificates and ratings.</li>
          </ul>
          <p className={P}>We use it only to run the services you signed up for.</p>

          <h2 className={H2}>Who handles it for us</h2>
          <ul className={`list-disc space-y-1 pl-5 ${P}`}>
            <li><span className="font-medium text-ink-900">Supabase</span>: our database and sign-in.</li>
            <li><span className="font-medium text-ink-900">Vercel</span>: hosts the website. Every page uses an encrypted (HTTPS) connection.</li>
            <li>
              <span className="font-medium text-ink-900">Xendit</span>: online invoice payments. It receives your email and
              the amount. You log in to GCash or Maya on their side; we never see your wallet details.
            </li>
            <li>
              <span className="font-medium text-ink-900">Anthropic (Claude)</span>: only for the AI features below, and only
              when MCPS staff switch them on.
            </li>
          </ul>
          <p className={P}>We don&apos;t sell your information or share it for advertising.</p>

          <h2 className={H2}>AI and your data</h2>
          <ul className={`list-disc space-y-1 pl-5 ${P}`}>
            <li>
              <span className="font-medium text-ink-900">Clairéa</span>, the chat assistant, answers from our own site
              information on our server. Your chat is not sent to an AI company and is not saved.
            </li>
            <li>
              Staff-only AI features (meeting write-ups, no-show reports, reading uploaded contracts) send only the text
              they need. Emails, phone numbers and ID or account numbers are removed first.
            </li>
            <li>The AI provider does not use this data to train its models.</li>
            <li>AI only drafts. A consultant checks and edits every draft, and no decision about you is made by AI.</li>
            <li>Only MCPS staff can use these features. Customers never send anything to AI.</li>
          </ul>

          <h2 className={H2}>Who can see it</h2>
          <p className={P}>
            You see your own records. MCPS staff see only what their role needs: the consultant sees projects and
            bookings, the accountant sees invoices and payments.
          </p>

          <h2 className={H2}>How long we keep it</h2>
          <p className={P}>
            Booking, project and payment records are kept while the engagement is active and for a reasonable period
            afterwards (typically 24 months) for legal and historical reference. Newsletter subscriptions are kept until
            you unsubscribe.
          </p>

          <h2 className={H2}>Your rights</h2>
          <p className={P}>
            Under the Data Privacy Act of 2012 (Republic Act No. 10173) you can ask what we hold about you, have it
            corrected, get a copy, object to its use, or have it deleted. You can delete your account yourself from My
            profile → Manage profile, or email{" "}
            <a className="text-maroon-800 underline-grow" href={`mailto:${site.email}`}>{site.email}</a>. If you are not
            satisfied, you may complain to the National Privacy Commission.
          </p>

          <p className="pt-6 text-xs uppercase tracking-[0.22em] text-ink-700">Last updated: November 2026</p>
        </div>
      </section>
    </>
  );
}
