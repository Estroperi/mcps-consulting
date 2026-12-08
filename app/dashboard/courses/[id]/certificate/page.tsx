import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { ProfileShell, SectionHead } from "@/components/account/ProfileShell";
import { CERT_SIGNER, CERT_SIGNER_TITLE, certificateFor } from "@/lib/learning/certificate";
import { IconArrowRight, IconChevronLeft } from "@/components/icons/Icon";

export const metadata: Metadata = { title: "E-certificate" };
export const dynamic = "force-dynamic";

/**
 * A finished course's e-certificate, in the Learning Hub of My profile:
 * clicking a completed course opens it here straight away, and Download
 * saves it as a PDF (client, 11 October 2026).
 */
export default async function CertificatePage({ params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=/dashboard/courses/${encodeURIComponent(params.id)}/certificate`);
  if (user.role !== "client") redirect("/dashboard");

  const cert = await certificateFor(user, params.id);
  if (!cert) redirect("/dashboard/courses");

  return (
    <ProfileShell user={user} active="courses">
      <SectionHead
        title={`E-certificate · ${cert.courseTitle}`}
        action={
          <>
            <Link
              href="/dashboard/courses"
              className="mr-auto inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.1em] text-maroon-800 transition hover:text-maroon-700"
            >
              <IconChevronLeft className="h-4 w-4" /> Learning Hub
            </Link>
            <Link
              href={`/learning-hub/${encodeURIComponent(cert.courseId)}`}
              className="rounded-full border border-cocoa-700/15 bg-white px-4 py-2 text-xs font-medium text-ink-900 transition hover:border-maroon-700/40"
            >
              Open the course
            </Link>
            <a
              href={`/api/learning/certificate/${encodeURIComponent(cert.courseId)}`}
              download
              className="inline-flex items-center gap-1.5 rounded-full bg-maroon-800 px-4 py-2 text-xs font-semibold text-cream-50 transition hover:bg-maroon-700"
            >
              Download PDF <IconArrowRight className="h-3.5 w-3.5" />
            </a>
          </>
        }
      />

      <article className="relative mx-auto flex w-full max-w-3xl flex-col overflow-hidden rounded-2xl border-[8px] border-double border-maroon-800/80 bg-cream-50 px-5 py-8 text-center shadow-soft sm:aspect-[1.414] sm:px-[6%] sm:py-[5%]">
        <div aria-hidden className="pointer-events-none absolute inset-2.5 rounded-xl border border-gold-500/60" />
        {/* The logo at the upper left (Sya, 8 December 2026). */}
        <Image
          src="/mcps-logo.png"
          alt="MCPS Consulting"
          width={120}
          height={103}
          className="absolute left-5 top-5 h-10 w-auto sm:left-[5%] sm:top-[6%] sm:h-16"
        />
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-maroon-800">MCPS Consulting</p>
        <h1 className="mt-3 font-display text-2xl text-ink-900 sm:text-3xl md:text-4xl">Certificate of Completion</h1>
        <p className="mt-4 text-sm text-ink-400">This certifies that</p>
        <p className="mt-1.5 break-words font-display text-2xl font-semibold text-maroon-800 md:text-3xl">{cert.name}</p>
        <p className="mt-3 text-sm text-ink-400">has completed the course</p>
        <p className="mt-1.5 break-words font-display text-xl text-ink-900 md:text-2xl">{cert.courseTitle}</p>
        <p className="mt-1 text-xs uppercase tracking-[0.1em] text-ink-400">
          {cert.category} · {cert.level}
        </p>

        <div className="mt-8 grid items-end gap-6 text-center sm:mt-auto sm:grid-cols-[1fr_1fr_auto] sm:gap-8 sm:pt-6">
          <div>
            <p className="font-display text-base text-ink-900">{cert.issued}</p>
            <p className="mt-1 border-t border-ink-900/30 pt-1 text-xs uppercase tracking-[0.1em] text-ink-400">
              Completed on
            </p>
          </div>
          <div>
            <p className="font-display text-base text-ink-900">{CERT_SIGNER}</p>
            <p className="mt-1 border-t border-ink-900/30 pt-1 text-xs uppercase tracking-[0.1em] text-ink-400">
              {CERT_SIGNER_TITLE}
            </p>
          </div>
          <CompletionSeal />
        </div>
        <div className="mt-8 sm:mt-6">
          <p className="text-xs italic text-ink-400">&ldquo;Made for Courageous and Purposeful Solutions&rdquo;</p>
        </div>
      </article>
    </ProfileShell>
  );
}

/* The "Course completion" seal at the bottom right, the same as the PDF's
   (Sya, 8 December 2026): scalloped maroon badge, words round the ring,
   the logo in the middle. */
const SCALLOP =
  Array.from({ length: 60 }, (_, i) => {
    const a = (i / 60) * Math.PI * 2;
    const r = i % 2 ? 54 : 59;
    return `${i ? "L" : "M"}${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
  }).join(" ") + " Z";

function CompletionSeal() {
  return (
    <svg
      viewBox="-60 -60 120 120"
      role="img"
      aria-label="Course completion seal"
      className="mx-auto h-24 w-24 sm:h-28 sm:w-28"
    >
      <defs>
        <path id="seal-top" d="M -39 0 A 39 39 0 0 1 39 0" />
        <path id="seal-bottom" d="M -44.5 0 A 44.5 44.5 0 0 0 44.5 0" />
      </defs>
      <path d={SCALLOP} fill="#6b1721" />
      <circle r="50" fill="none" stroke="#cca34d" strokeWidth="0.8" />
      <circle r="33" fill="#fbf6ec" stroke="#cca34d" strokeWidth="1" />
      <text fill="#fbf6ec" fontSize="7.5" fontWeight="700" letterSpacing="1.6">
        <textPath href="#seal-top" startOffset="50%" textAnchor="middle">COURSE</textPath>
      </text>
      <text fill="#fbf6ec" fontSize="7.5" fontWeight="700" letterSpacing="1.6">
        <textPath href="#seal-bottom" startOffset="50%" textAnchor="middle">COMPLETION</textPath>
      </text>
      <image href="/mcps-logo.png" x="-27" y="-25" width="58" height="50" />
    </svg>
  );
}
