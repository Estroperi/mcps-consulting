import type { Metadata } from "next";
import Link from "next/link";
import { courses } from "@/data/courses";
import { Courses } from "@/lib/db/store";
import { CourseAuthoring } from "@/components/admin/CourseAuthoring";
import { Reveal } from "@/components/ui/Reveal";
import {
  IconBookOpen,
  IconArrowUpRight,
  IconStar,
} from "@/components/icons/Icon";
import { cn, formatCompact } from "@/lib/utils";

export const metadata: Metadata = { title: "Admin · Courses" };

export default async function AdminCoursesPage() {
  const managed = await Courses.list();

  const free = courses.filter((c) => c.tier === "free");
  const premium = courses.filter((c) => c.tier === "premium");
  const totalEnrolled = courses.reduce((acc, c) => acc + c.enrolled, 0);
  const totalRevenuePotential = premium.reduce(
    (acc, c) => acc + (c.price ?? 0) * c.enrolled,
    0,
  );

  return (
    <>
      {/* Authoring first: the catalog below is the seeded eight, which
          are fixtures managed in code. What an admin came here to do is
          write the next one. */}
      <Reveal>
        <div className="mb-10">
          <CourseAuthoring courses={managed} />
        </div>
      </Reveal>

      <Reveal>
        <header className="mb-8">
          <p className="font-script text-3xl text-maroon-700/80 -rotate-2">
            the catalog,
          </p>
          <h1 className="mt-1 font-display text-display-md text-ink-900">
            Learning Hub.
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-ink-400">
            {free.length} free · {premium.length} premium ·{" "}
            {formatCompact(totalEnrolled)} total enrollments. Editing courses
            in-app arrives once the catalog moves to Supabase — for now the
            source of truth is <code>data/courses.ts</code>.
          </p>
        </header>
      </Reveal>

      <Reveal>
        <div className="mb-8 grid gap-4 sm:grid-cols-3">
          <Stat label="Total enrolled" value={formatCompact(totalEnrolled)} />
          <Stat
            label="Lifetime revenue potential"
            value={`₱${formatCompact(totalRevenuePotential)}`}
            sub={`${premium.length} premium × enrollments`}
          />
          <Stat
            label="Avg rating"
            value={
              (
                courses.reduce((a, c) => a + c.rating, 0) / courses.length
              ).toFixed(2) + " / 5"
            }
            sub={`${formatCompact(courses.reduce((a, c) => a + c.ratingsCount, 0))} ratings`}
          />
        </div>
      </Reveal>

      <div className="space-y-3">
        {courses.map((c) => (
          <Reveal key={c.id}>
            <article className="card flex flex-wrap items-center justify-between gap-4 p-5">
              <div className="flex min-w-0 items-start gap-4">
                <div
                  className={cn(
                    "h-14 w-14 shrink-0 rounded-2xl bg-gradient-to-br ring-1 ring-cocoa-700/10",
                    c.cover,
                  )}
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-[0.6rem] font-bold uppercase tracking-[0.18em]",
                        c.tier === "premium"
                          ? "bg-gold-500 text-cocoa-900"
                          : "bg-maroon-50 text-maroon-800",
                      )}
                    >
                      {c.tier}
                    </span>
                    <span className="text-[0.65rem] uppercase tracking-[0.18em] text-ink-400">
                      {c.category} · {c.level}
                    </span>
                  </div>
                  <p className="mt-1 font-display text-lg text-ink-900">
                    {c.title}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-400">
                    {c.duration} · {c.lessons} lessons
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs text-ink-400">
                <span className="inline-flex items-center gap-1">
                  <IconStar className="h-3.5 w-3.5 text-gold-500" />
                  {c.rating} ({formatCompact(c.ratingsCount)})
                </span>
                <span className="inline-flex items-center gap-1">
                  <IconBookOpen className="h-3.5 w-3.5" />
                  {formatCompact(c.enrolled)} enrolled
                </span>
                {c.tier === "premium" ? (
                  <span className="font-medium text-ink-900">
                    ₱{c.price?.toLocaleString()}
                  </span>
                ) : null}
                <Link
                  href={`/learning-hub/${c.id}`}
                  target="_blank"
                  className="inline-flex items-center gap-1 text-maroon-800"
                >
                  <span className="underline-grow">View</span>
                  <IconArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </article>
          </Reveal>
        ))}
      </div>
    </>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="card p-5">
      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-ink-400">
        {label}
      </p>
      <p className="mt-2 font-display text-2xl text-ink-900">{value}</p>
      {sub ? <p className="mt-0.5 text-xs text-ink-400">{sub}</p> : null}
    </div>
  );
}
