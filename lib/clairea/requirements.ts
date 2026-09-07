/**
 * What an engagement still owes, derived from what's already filed.
 *
 * The contract is the hinge. Before it is signed nothing else is really
 * due — chasing a client for meeting notes on work that hasn't been agreed
 * is noise. The moment a contract lands the engagement is live, and the
 * paperwork that has to exist alongside it becomes outstanding.
 *
 * Pure rules, no AI. The stage machine below is the whole of it: the same
 * inputs always produce the same checklist, which is what makes it safe to
 * show on a dashboard someone makes decisions from.
 */

import type { ProjectLeadDoc, ProjectLeadDocLabel } from "@/lib/db/store";
import { docLabel } from "@/lib/db/store";

export type EngagementStage = "prospecting" | "contracted";

export type Requirement = {
  label: ProjectLeadDocLabel;
  /** What to call it in the UI. */
  title: string;
  /** Why the engagement needs it — shown as the hint under the row. */
  why: string;
  satisfied: boolean;
  /** How many matching documents are already filed. */
  count: number;
  /**
   * Blocking items are the ones that make the engagement incomplete as a
   * record; the rest are good practice.
   */
  severity: "required" | "recommended";
};

export type RequirementReport = {
  stage: EngagementStage;
  /** Present so the UI can lead with the headline. */
  headline: string;
  requirements: Requirement[];
  missingRequired: number;
};

/**
 * The document set an active engagement is expected to carry.
 *
 * `brief` covers meeting notes, kickoff decks and agendas — they share a
 * label in the store, so they share a row here.
 */
const CONTRACTED_SET: Array<Omit<Requirement, "satisfied" | "count">> = [
  {
    label: "contract",
    title: "Signed contract",
    why: "The agreement the engagement runs on.",
    severity: "required",
  },
  {
    label: "brief",
    title: "Meeting notes or kickoff brief",
    why: "What was agreed in the room, so delivery matches the contract.",
    severity: "required",
  },
  {
    label: "invoice",
    title: "Invoice",
    why: "Contracted work has to be billed against the agreement.",
    severity: "required",
  },
  {
    label: "receipt",
    title: "Proof of payment",
    why: "Closes the loop on money received.",
    severity: "recommended",
  },
  {
    label: "proposal",
    title: "Original proposal",
    why: "Shows what was scoped before the contract was drawn.",
    severity: "recommended",
  },
];

/** Before a contract exists, only the proposal is genuinely expected. */
const PROSPECTING_SET: Array<Omit<Requirement, "satisfied" | "count">> = [
  {
    label: "proposal",
    title: "Proposal or quotation",
    why: "What is being offered, before anything is signed.",
    severity: "required",
  },
  {
    label: "brief",
    title: "Discovery notes",
    why: "What the client said they need.",
    severity: "recommended",
  },
  {
    label: "contract",
    title: "Signed contract",
    why: "Attach this to move the engagement from prospect to active.",
    severity: "recommended",
  },
];

export function buildRequirements(docs: ProjectLeadDoc[]): RequirementReport {
  const counts = new Map<ProjectLeadDocLabel, number>();
  for (const d of docs) {
    const l = docLabel(d);
    counts.set(l, (counts.get(l) ?? 0) + 1);
  }

  const hasContract = (counts.get("contract") ?? 0) > 0;
  const stage: EngagementStage = hasContract ? "contracted" : "prospecting";
  const set = hasContract ? CONTRACTED_SET : PROSPECTING_SET;

  const requirements: Requirement[] = set.map((r) => {
    const count = counts.get(r.label) ?? 0;
    return { ...r, count, satisfied: count > 0 };
  });

  const missingRequired = requirements.filter(
    (r) => r.severity === "required" && !r.satisfied,
  ).length;

  return {
    stage,
    headline: headlineFor(stage, missingRequired),
    requirements,
    missingRequired,
  };
}

function headlineFor(stage: EngagementStage, missing: number): string {
  if (stage === "prospecting") {
    return missing === 0
      ? "Prospect — everything expected at this stage is filed."
      : "Prospect — no contract attached yet.";
  }
  if (missing === 0) return "Contracted — the document set is complete.";
  return missing === 1
    ? "Contracted — 1 required document is still missing."
    : `Contracted — ${missing} required documents are still missing.`;
}
