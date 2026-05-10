/**
 * Project Leads — admin shares working docs with a specific customer
 * (think Outlook's "share file with..." flow). Each lead represents one
 * engagement; documents inside it are the deliverables, briefs, and
 * recordings the customer needs visibility into.
 *
 * Seeded for the demo; in Wave 5 this moves to Supabase storage +
 * row-level policies (admin can write all, customer can read their own).
 */

export type ProjectLeadStatus = "active" | "draft" | "archived";

export type ProjectLeadDoc = {
  id: string;
  name: string;
  size: string;       // e.g. "2.4 MB"
  kind: "pdf" | "doc" | "slide" | "sheet" | "video";
  uploadedAt: string; // ISO
  uploadedBy: string;
};

export type ProjectLead = {
  id: string;
  title: string;
  customerName: string;
  customerEmail: string;
  organization: string;
  owner: string;     // admin assigned
  status: ProjectLeadStatus;
  startedAt: string; // ISO
  summary: string;
  docs: ProjectLeadDoc[];
};

export const projectLeads: ProjectLead[] = [
  {
    id: "lead-mariposa-leadership",
    title: "Mariposa Group · Leadership academy rollout",
    customerName: "Reyna Calderon",
    customerEmail: "rcalderon@mariposa.ph",
    organization: "Mariposa Group",
    owner: "Coach Tina Sioson",
    status: "active",
    startedAt: "2026-04-12T09:00:00+08:00",
    summary:
      "Six-month leadership academy for 24 frontline managers. Cohort one underway, second cohort scoping in progress.",
    docs: [
      {
        id: "doc-1",
        name: "Cohort 1 — Kickoff brief.pdf",
        size: "1.8 MB",
        kind: "pdf",
        uploadedAt: "2026-04-14T10:14:00+08:00",
        uploadedBy: "Coach Tina",
      },
      {
        id: "doc-2",
        name: "Module 1 deck — Coaching foundations.pptx",
        size: "12.4 MB",
        kind: "slide",
        uploadedAt: "2026-04-21T15:02:00+08:00",
        uploadedBy: "Coach Tina",
      },
      {
        id: "doc-3",
        name: "Pulse survey — wave 1 results.xlsx",
        size: "640 KB",
        kind: "sheet",
        uploadedAt: "2026-05-02T08:30:00+08:00",
        uploadedBy: "Coach Tina",
      },
    ],
  },
  {
    id: "lead-tessera-culture",
    title: "Tessera Tech · Culture diagnostic",
    customerName: "Marco Villaluz",
    customerEmail: "marco.villaluz@tessera.io",
    organization: "Tessera Tech",
    owner: "Coach Tina Sioson",
    status: "active",
    startedAt: "2026-04-28T09:00:00+08:00",
    summary:
      "Eight-week culture diagnostic across product + engineering. Listening sessions wrapping; report due end of June.",
    docs: [
      {
        id: "doc-4",
        name: "Listening sessions — synthesis.docx",
        size: "320 KB",
        kind: "doc",
        uploadedAt: "2026-05-06T11:48:00+08:00",
        uploadedBy: "Coach Tina",
      },
      {
        id: "doc-5",
        name: "Anonymized quote bank.xlsx",
        size: "210 KB",
        kind: "sheet",
        uploadedAt: "2026-05-08T16:21:00+08:00",
        uploadedBy: "Coach Tina",
      },
    ],
  },
  {
    id: "lead-aboitiz-coaching-circle",
    title: "Aboitiz · Senior leaders coaching circle",
    customerName: "Marcia Reyes",
    customerEmail: "client@mcps.test",
    organization: "Aboitiz Group",
    owner: "Coach Tina Sioson",
    status: "active",
    startedAt: "2026-04-01T09:00:00+08:00",
    summary:
      "12-week coaching circle for 8 senior leaders. Bi-weekly group calls plus one private 1:1 each.",
    docs: [
      {
        id: "doc-7",
        name: "Welcome packet — Cohort 1.pdf",
        size: "1.1 MB",
        kind: "pdf",
        uploadedAt: "2026-04-02T09:30:00+08:00",
        uploadedBy: "Coach Tina",
      },
      {
        id: "doc-8",
        name: "Reflection prompts — Weeks 1-4.docx",
        size: "180 KB",
        kind: "doc",
        uploadedAt: "2026-04-09T10:14:00+08:00",
        uploadedBy: "Coach Tina",
      },
      {
        id: "doc-9",
        name: "Session 3 recording.mp4",
        size: "184 MB",
        kind: "video",
        uploadedAt: "2026-04-30T19:02:00+08:00",
        uploadedBy: "Coach Tina",
      },
    ],
  },
  {
    id: "lead-altavista-feedback",
    title: "Altavista Capital · Feedback fluency workshops",
    customerName: "Joana Pacheco",
    customerEmail: "j.pacheco@altavista.com.ph",
    organization: "Altavista Capital",
    owner: "Coach Tina Sioson",
    status: "draft",
    startedAt: "2026-05-04T09:00:00+08:00",
    summary:
      "Three half-day workshops for senior managers. Proposal sent; awaiting countersigned SOW.",
    docs: [
      {
        id: "doc-6",
        name: "Proposal — Feedback fluency Q3.pdf",
        size: "920 KB",
        kind: "pdf",
        uploadedAt: "2026-05-04T17:08:00+08:00",
        uploadedBy: "Coach Tina",
      },
    ],
  },
];

export function findProjectLeadsForCustomer(email: string) {
  const e = email.toLowerCase();
  return projectLeads.filter((p) => p.customerEmail.toLowerCase() === e);
}
