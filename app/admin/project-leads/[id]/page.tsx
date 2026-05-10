"use client";

import * as React from "react";
import Link from "next/link";
import { notFound, useParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { projectLeads, type ProjectLeadDoc } from "@/data/projectLeads";
import { Reveal } from "@/components/ui/Reveal";
import {
  IconChevronLeft,
  IconBriefcase,
  IconArrowRight,
  IconMail,
  IconPlus,
  IconCheck,
  IconClose,
} from "@/components/icons/Icon";
import { cn } from "@/lib/utils";

const kindStyles: Record<ProjectLeadDoc["kind"], string> = {
  pdf: "bg-maroon-50 text-maroon-800",
  doc: "bg-bone-100 text-cocoa-700",
  slide: "bg-gold-500/15 text-cocoa-900",
  sheet: "bg-bone-100 text-cocoa-700",
  video: "bg-cocoa-700 text-cream-50",
};

export default function ProjectLeadDetail() {
  const params = useParams<{ id: string }>();
  const lead = projectLeads.find((l) => l.id === params.id);
  if (!lead) notFound();

  const [docs, setDocs] = React.useState(lead.docs);
  const [showUpload, setShowUpload] = React.useState(false);
  const [docName, setDocName] = React.useState("");
  const [docKind, setDocKind] = React.useState<ProjectLeadDoc["kind"]>("pdf");
  const [justShared, setJustShared] = React.useState(false);

  function shareDoc(e: React.FormEvent) {
    e.preventDefault();
    if (!docName.trim()) return;
    const fresh: ProjectLeadDoc = {
      id: `doc-${Date.now()}`,
      name: docName.trim(),
      size: "—",
      kind: docKind,
      uploadedAt: new Date().toISOString(),
      uploadedBy: "Coach Tina",
    };
    setDocs((prev) => [fresh, ...prev]);
    setDocName("");
    setShowUpload(false);
    setJustShared(true);
    setTimeout(() => setJustShared(false), 2000);
  }

  return (
    <>
      <Reveal>
        <Link
          href="/admin/project-leads"
          className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.22em] text-maroon-800 transition hover:text-maroon-700"
        >
          <IconChevronLeft className="h-4 w-4" />
          Back to project leads
        </Link>

        <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="rounded-full bg-maroon-50 px-2.5 py-0.5 text-[0.6rem] font-bold uppercase tracking-[0.18em] text-maroon-800">
              {lead.status}
            </span>
            <h1 className="mt-2 font-display text-display-md text-ink-900">
              {lead.title}
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-ink-400">{lead.summary}</p>
          </div>
        </div>
      </Reveal>

      <Reveal>
        <div className="mt-8 grid gap-4 lg:grid-cols-3">
          <InfoCard
            label="Customer"
            value={lead.customerName}
            sub={lead.customerEmail}
            href={`mailto:${lead.customerEmail}`}
          />
          <InfoCard label="Organization" value={lead.organization} />
          <InfoCard
            label="Owner"
            value={lead.owner}
            sub={`Started ${new Date(lead.startedAt).toLocaleDateString()}`}
          />
        </div>
      </Reveal>

      <Reveal>
        <article className="card mt-8 p-6 md:p-8">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl text-ink-900">Shared documents</h2>
              <p className="mt-1 text-xs text-ink-400">
                {lead.customerName} sees these inside their dashboard.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowUpload((s) => !s)}
              className="btn-primary"
            >
              <IconPlus className="h-4 w-4" />
              Share a document
            </button>
          </div>

          <AnimatePresence>
            {showUpload ? (
              <motion.form
                onSubmit={shareDoc}
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="mb-5 overflow-hidden rounded-2xl border border-dashed border-maroon-700/30 bg-bone-50/60 p-5"
              >
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-400">
                  Document name
                </p>
                <input
                  value={docName}
                  onChange={(e) => setDocName(e.target.value)}
                  placeholder="Q3 working session — recap.pdf"
                  className="mt-2 w-full rounded-2xl border border-ink-900/10 bg-white px-4 py-3 text-sm outline-none focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10"
                  autoFocus
                />
                <p className="mt-4 text-xs font-semibold uppercase tracking-[0.18em] text-ink-400">
                  Type
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(["pdf", "doc", "slide", "sheet", "video"] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setDocKind(k)}
                      className={`rounded-full border px-4 py-1.5 text-xs uppercase tracking-[0.18em] transition ${
                        docKind === k
                          ? "border-maroon-800 bg-maroon-800 text-cream-50"
                          : "border-ink-900/10 hover:border-maroon-700/40"
                      }`}
                    >
                      {k}
                    </button>
                  ))}
                </div>
                <div className="mt-5 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowUpload(false)}
                    className="btn-ghost"
                  >
                    <IconClose className="h-4 w-4" /> Cancel
                  </button>
                  <button type="submit" className="btn-primary">
                    Share with {lead.customerName.split(" ")[0]}
                    <IconArrowRight />
                  </button>
                </div>
              </motion.form>
            ) : null}
          </AnimatePresence>

          {justShared ? (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-4 inline-flex items-center gap-2 rounded-full bg-maroon-800 px-3 py-1.5 text-xs text-cream-50"
            >
              <IconCheck className="h-3.5 w-3.5" /> Shared. The customer was notified.
            </motion.div>
          ) : null}

          <ul className="divide-y divide-cocoa-700/5">
            {docs.map((d) => (
              <li
                key={d.id}
                className="flex flex-wrap items-center justify-between gap-3 py-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={cn(
                      "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-[0.6rem] font-bold uppercase tracking-[0.18em]",
                      kindStyles[d.kind],
                    )}
                  >
                    {d.kind}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink-900">
                      {d.name}
                    </p>
                    <p className="text-xs text-ink-400">
                      {d.size} · uploaded by {d.uploadedBy} ·{" "}
                      {new Date(d.uploadedAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                <span className="text-[0.6rem] uppercase tracking-[0.22em] text-maroon-800">
                  Visible to customer
                </span>
              </li>
            ))}
          </ul>
        </article>
      </Reveal>
    </>
  );
}

function InfoCard({
  label,
  value,
  sub,
  href,
}: {
  label: string;
  value: string;
  sub?: string;
  href?: string;
}) {
  const inner = (
    <div className="card h-full p-5">
      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-ink-400">
        {label}
      </p>
      <p className="mt-2 inline-flex items-center gap-2 font-display text-lg text-ink-900">
        {label === "Customer" ? <IconMail className="h-4 w-4 text-maroon-800" /> : null}
        {label === "Owner" ? <IconBriefcase className="h-4 w-4 text-maroon-800" /> : null}
        {value}
      </p>
      {sub ? <p className="mt-1 text-xs text-ink-400">{sub}</p> : null}
    </div>
  );

  return href ? (
    <a href={href} className="block">
      {inner}
    </a>
  ) : (
    inner
  );
}
