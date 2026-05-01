import type { Metadata } from "next";
import { PageHero } from "@/components/layout/PageHero";

export const metadata: Metadata = { title: "Terms" };

export default function TermsPage() {
  return (
    <>
      <PageHero
        eyebrow="Terms"
        title={<>The <span className="italic font-light gradient-text">small print</span>, plainly.</>}
        description="A short, readable version of the legal terms for using mcpsconsulting.com and the Learning Hub."
      />

      <section className="container-x pb-24">
        <div className="mx-auto max-w-3xl space-y-6 text-ink-900">
          <h2 className="font-display text-2xl">Using this site</h2>
          <p className="text-ink-400">
            By using mcpsconsulting.com, you agree to behave reasonably — no scraping, no
            automated abuse, no impersonation. We reserve the right to suspend access if
            those rules are broken.
          </p>

          <h2 className="font-display text-2xl">Courses & masterclasses</h2>
          <p className="text-ink-400">
            Premium courses grant lifetime, single-user access. Account sharing isn't allowed.
            Course materials are copyrighted; you can use them in your own life and team but
            can't republish or resell them. Refunds are available within 14 days of purchase
            if you've completed less than 25% of the course.
          </p>

          <h2 className="font-display text-2xl">Bookings</h2>
          <p className="text-ink-400">
            Discovery calls are free. Coaching and consulting bookings imply consent to a
            follow-up email and (where applicable) a quoted statement of work. Cancellations
            with at least 24 hours notice incur no fee.
          </p>

          <h2 className="font-display text-2xl">Liability</h2>
          <p className="text-ink-400">
            We do our best to make programs and content useful, but outcomes depend on
            context, effort, and many factors outside our control. We can't be held liable
            for business decisions you make based on our content.
          </p>

          <p className="pt-6 text-xs uppercase tracking-[0.22em] text-ink-400">
            Last updated: April 2026
          </p>
        </div>
      </section>
    </>
  );
}
