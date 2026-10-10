import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { Accounts, Enrollments } from "@/lib/db/store";
import { findCourse } from "@/lib/catalog";
import { courseAccessFor } from "@/lib/learning/access";
import { PrintButton } from "@/components/learning/PrintButton";
import { IconChevronLeft } from "@/components/icons/Icon";

export const metadata: Metadata = { title: "Certificate" };
export const dynamic = "force-dynamic";

/**
 * A certificate of completion, for a course finished in full — what My
 * profile's "Certificates" count counts (client's draft, 10 October 2026).
 * Printed or saved as a PDF from the browser; only the certificate prints.
 */
export default async function CertificatePage({ params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=/dashboard/courses/${encodeURIComponent(params.id)}/certificate`);
  if (user.role !== "client") redirect("/dashboard");

  const course = await findCourse(params.id);
  if (!course) notFound();
  const [access, enrollments, account] = await Promise.all([
    courseAccessFor(user.email),
    Enrollments.listForUser(user.id),
    Accounts.get(user.id).catch(() => null),
  ]);
  const enrolment = enrollments.find((e) => e.course_id === course.id);
  if (!access.unlocked.has(course.id) || !enrolment || enrolment.progress < 100) {
    redirect("/dashboard/courses");
  }

  const name = account?.name || user.name || user.email;
  const issued = new Date().toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "Asia/Manila",
  });

  return (
    <section className="container-x pb-20 pt-28 md:pt-32">
      {/* Only the certificate goes to the printer. */}
      <style>{`@media print {
        body * { visibility: hidden !important; }
        .certificate, .certificate * { visibility: visible !important; }
        .certificate { position: fixed; inset: 0; margin: 0; border-radius: 0; box-shadow: none; }
        @page { size: A4 landscape; margin: 0; }
      }`}</style>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/dashboard/courses"
          className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.22em] text-maroon-800 transition hover:text-maroon-700"
        >
          <IconChevronLeft className="h-4 w-4" /> Back to the Learning Hub
        </Link>
        <PrintButton />
      </div>

      <article className="certificate relative mx-auto aspect-[1.414] w-full max-w-4xl overflow-hidden rounded-3xl border-[10px] border-double border-maroon-800/80 bg-cream-50 p-[6%] text-center shadow-warm-glow">
        <div aria-hidden className="pointer-events-none absolute inset-3 rounded-2xl border border-gold-500/60" />
        <p className="text-xs font-semibold uppercase tracking-[0.4em] text-maroon-800">MCPS Consulting</p>
        <h1 className="mt-4 font-display text-4xl text-ink-900 md:text-5xl">Certificate of Completion</h1>
        <p className="mt-6 text-sm text-ink-400 md:text-base">This certifies that</p>
        <p className="mt-2 font-display text-3xl font-semibold text-maroon-800 md:text-4xl">{name}</p>
        <p className="mt-5 text-sm text-ink-400 md:text-base">has completed every lesson of the course</p>
        <p className="mt-2 font-display text-2xl text-ink-900 md:text-3xl">{course.title}</p>
        <p className="mt-1 text-xs uppercase tracking-[0.2em] text-ink-400">
          {course.category} · {course.level}
        </p>

        <div className="mt-[7%] grid grid-cols-2 gap-10 text-left">
          <div>
            <p className="font-display text-lg text-ink-900">{issued}</p>
            <p className="mt-1 border-t border-ink-900/30 pt-1 text-xs uppercase tracking-[0.18em] text-ink-400">Date issued</p>
          </div>
          <div>
            <p className="font-display text-lg text-ink-900">Ma. Cristina Palmario – Sioson</p>
            <p className="mt-1 border-t border-ink-900/30 pt-1 text-xs uppercase tracking-[0.18em] text-ink-400">
              Leadership Coach and Human Capital Consultant
            </p>
          </div>
        </div>
        <p className="absolute inset-x-0 bottom-[5%] text-[0.7rem] italic text-ink-400">
          &ldquo;Made for Courageous and Purposeful Solutions&rdquo;
        </p>
      </article>
    </section>
  );
}
