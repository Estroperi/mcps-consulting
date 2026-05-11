import type { Metadata } from "next";
import Link from "next/link";
import { ProjectLeads } from "@/lib/db/store";
import { Reveal } from "@/components/ui/Reveal";
import {
  IconBriefcase,
  IconArrowRight,
  IconMail,
  IconSparkle,
} from "@/components/icons/Icon";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Admin · Project Leads" };
export const dynamic = "force-dynamic";

const statusStyles: Record<string, string> = {
  active: "bg-maroon-50 text-maroon-800",
  draft: "bg-gold-500/15 text-cocoa-900",
  archived: "bg-bone-100 text-ink-400",
};

export default async function AdminProjectLeadsPage() {
  const projectLeads = await ProjectLeads.list();
  const active = projectLeads.filter((l) => l.status === "active").length;
  const draft = projectLeads.filter((l) => l.status === "draft").length;
  const totalDocs = projectLeads.reduce((acc, l) => acc + l.docs.length, 0);

  return (
    <>
      <Reveal>
        <header className="mb-8 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-script text-3xl text-maroon-700/80 -rotate-2">
              for the work,
            </p>
            <h1 className="mt-1 font-display text-display-md text-ink-900">
              Project <span className="accent-ital gradient-text">Leads</span>.
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-ink-400">
              One private workspace per engagement. Upload briefs, decks, and
              recordings — your assigned customer sees only their own lead.
            </p>
          </div>
          <Link href="/admin/project-leads/new" className="btn-primary">
            <IconSparkle className="h-4 w-4" /> New project lead
            <IconArrowRight />
          </Link>
        </header>
      </Reveal>

      <Reveal>
        <div className="mb-8 grid gap-4 sm:grid-cols-3">
          <Stat label="Active engagements" value={active.toString()} />
          <Stat label="Drafts in scoping" value={draft.toString()} />
          <Stat label="Documents shared" value={totalDocs.toString()} />
        </div>
      </Reveal>

      <div className="space-y-3">
        {projectLeads.map((lead) => (
          <Reveal key={lead.id}>
            <article className="card p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-[0.6rem] font-bold uppercase tracking-[0.18em]",
                        statusStyles[lead.status],
                      )}
                    >
                      {lead.status}
                    </span>
                    <span className="text-[0.65rem] uppercase tracking-[0.18em] text-ink-400">
                      Owner · {lead.owner}
                    </span>
                  </div>
                  <h2 className="mt-1.5 font-display text-xl text-ink-900">
                    {lead.title}
                  </h2>
                  <p className="mt-1.5 max-w-3xl text-sm text-ink-400">
                    {lead.summary}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-ink-400">
                    <span className="inline-flex items-center gap-1.5">
                      <IconMail className="h-3.5 w-3.5" />
                      {lead.customerName} · {lead.customerEmail}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <IconBriefcase className="h-3.5 w-3.5" />
                      {lead.docs.length} document{lead.docs.length === 1 ? "" : "s"}
                    </span>
                  </div>
                </div>
                <Link
                  href={`/admin/project-leads/${lead.id}`}
                  className="btn-ghost shrink-0"
                >
                  Open lead
                  <IconArrowRight />
                </Link>
              </div>
            </article>
          </Reveal>
        ))}
      </div>
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="card p-5">
      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-ink-400">
        {label}
      </p>
      <p className="mt-2 font-display text-2xl text-ink-900">{value}</p>
    </div>
  );
}
