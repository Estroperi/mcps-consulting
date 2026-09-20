/**
 * MP-10 as the team drew it, and what the review changed.
 *
 * The sheet that came back asked one question — where does the decision
 * for paying in cash or online go — and asked for the rest of the
 * drawing to be checked while we were in there.
 *
 * The answer to the question is that the place they put it is the right
 * one, and the reason is worth saying out loud at the defence: cash or
 * online is a property of a payment, so it can only be asked once a
 * payment exists. On the [nothing received yet] side there is nothing to
 * classify. Anywhere earlier — next to the instalment question, say —
 * the diagram would be asking an invoice that is still being encoded how
 * somebody is going to pay it.
 *
 * DRAWN below is their sheet, node for node, including the two things
 * the review moves. It is kept so the paper can show the before and the
 * after, and so nobody has to take the findings on trust.
 */

import type { Major, ANode, AEdge } from "./major";

const a = (id: string, row: number, col: number, text: string): ANode => ({
  id, kind: "action", row, col, text,
});
const d = (id: string, row: number, col: number): ANode => ({ id, kind: "decision", row, col });
const mg = (id: string, row: number, col: number): ANode => ({ id, kind: "merge", row, col });
const st = (id: string, row: number, col: number): ANode => ({ id, kind: "start", row, col });
const en = (id: string, row: number, col: number): ANode => ({ id, kind: "end", row, col });
const e = (from: string, to: string, guard?: string): AEdge => ({ from, to, guard });

/** Their drawing. No performer labels, because the sheet has none. */
export const DRAWN: Major = {
  num: "MP-10",
  name: "Invoicing and Payment Settlement — as the team drew it",
  covers: [],
  what: "The sheet handed back for checking, redrawn from the team's own diagram.",
  activity: {
    nodes: [
      st("s", 0, 0),
      a("contract", 1, 0, "View Project Document"),
      a("enc", 2, 0, "Encode Invoice"),
      d("inst", 3, 0),
      a("plan", 4, 1, "Set Payment Plan"),
      mg("m", 5, 0),
      a("issue", 6, 0, "Issue Invoice"),
      a("cust", 7, 0, "View Issued Invoice"),
      a("list", 8, 0, "View Payment List"),
      d("paid", 9, 0),
      d("how", 10, 0),
      a("wait", 10, 2, "Leave Balance Outstanding"),
      a("online", 11, -1, "Encode Online Payment"),
      a("cash", 11, 1, "Encode Cash Payment"),
      mg("m3", 12, 0),
      a("rcpt", 13, 0, "Generate Receipt"),
      mg("m2", 14, 0),
      a("bal", 15, 0, "Update Remaining Balance"),
      en("e", 16, 0),
    ],
    edges: [
      e("s", "contract"), e("contract", "enc"), e("enc", "inst"),
      e("inst", "m", "settled in full"),
      e("inst", "plan", "paid by instalments"),
      e("plan", "m"),
      e("m", "issue"), e("issue", "cust"), e("cust", "list"), e("list", "paid"),
      e("paid", "how", "payment received"),
      e("paid", "wait", "nothing received yet"),
      e("how", "online", "paid online"),
      e("how", "cash", "paid in cash"),
      e("online", "m3"), e("cash", "m3"),
      e("m3", "rcpt"), e("rcpt", "m2"),
      e("wait", "m2"), e("m2", "bal"), e("bal", "e"),
    ],
  },
  /* Their sheet is an activity diagram only; the sequence lives with the
     corrected version in the main set. */
  sequence: { lifelines: [], messages: [] },
};

export type Finding = {
  kind: "answer" | "wrong" | "name" | "notation";
  title: string;
  drew: string;
  why: string;
  now: string;
};

export const REVIEW: Finding[] = [
  {
    kind: "answer",
    title: "The cash-or-online decision is in the right place",
    drew: "A second diamond on the [payment received] branch, splitting into [paid online] and [paid in cash], the two rails meeting again before the receipt.",
    why: "How the money arrived is a fact about a payment, so the question can only be asked once there is a payment to ask it about. On the [nothing received yet] side there is nothing to classify, and before the invoice is even issued there is nothing to classify either — an invoice being encoded cannot say how it will be settled. Putting it beside the instalment question, which is where it is tempting to put it, would be exactly that mistake.",
    now: "Kept as drawn. The only change on this part of the sheet is what the left rail is called — see below.",
  },
  {
    kind: "wrong",
    title: "Update Remaining Balance runs even when nothing was paid",
    drew: "The [nothing received yet] branch runs down into the same merge as the receipt, and Update Remaining Balance sits under that merge, so both branches reach it.",
    why: "Nothing was received on that branch — Leave Balance Outstanding is the whole of what happens there. Updating a remaining balance after it says, in UML, that the system rewrites the balance when no money came in. A panel that follows the [nothing received yet] token to the end will land on that box and ask what it updated it with.",
    now: "Update Remaining Balance moved up onto the payment branch, straight after Generate Receipt. The merge is now the last thing before the end node, which is what a merge is for: bringing two finished branches back to one exit.",
  },
  {
    kind: "name",
    title: "An online payment is verified, not encoded",
    drew: "Encode Online Payment, opposite Encode Cash Payment.",
    why: "The two rails are not the same work. An online payment reaches the system on its own — the customer pays through the gateway and the payment lands with their reference on it — so the accountant is confirming something already there. Cash is the opposite: nothing about it reaches the system until somebody types it in, which is what encoding means. Two boxes both called Encode hide the one difference between the branches, which is the thing the decision was split for.",
    now: "Verify Online Payment against Encode Cash Payment. The sequence diagram shows why: the customer's payment goes through the : Payment Gateway lifeline before the accountant ever opens the payment list.",
  },
  {
    kind: "name",
    title: "[settled in full] is a guard about money on a decision about terms",
    drew: "The first diamond, right after Encode Invoice, branches on [settled in full] and [paid by instalments].",
    why: "At that point on the sheet the invoice has not been issued, let alone paid, so nothing can be settled yet. The decision there is about the terms — is this invoice one payment or a schedule of them. Reading the two guards together, one is in the future tense and the other in the past.",
    now: "[paid in full] against [paid by instalments]. Same branch, same shape, both guards now describing the terms being set.",
  },
  {
    kind: "notation",
    title: "No sheet says who does each step",
    drew: "Plain action boxes, so every step reads as the accountant's.",
    why: "Three roles are on this sheet. The accountant encodes and issues, the customer views the issued invoice, and the system generates the receipt and updates the balance. View Issued Invoice in particular is not the accountant's step at all, and nothing on the drawing says so.",
    now: "Each box carries its performer underneath, the same as the other ten major processes. That is what lets an activity diagram carry several roles without becoming a swimlane.",
  },
];

/** Things the draft got right that are easy to talk yourself out of. */
export const KEPT: string[] = [
  "Starting at View Project Document. The invoice is billed against the signed contract, so reading the document is genuinely the first step and not decoration.",
  "Leave Balance Outstanding as an action. It looks like doing nothing, but it is a real outcome — the invoice stays open and the balance stands — and giving it a box is what keeps the [nothing received yet] branch from dangling.",
  "Generate Receipt on the payment branch only. No money, no receipt.",
  "One decision, two guards, one merge, all the way through. The branches never cross and never rejoin anywhere but a merge.",
  "The customer's View Issued Invoice sitting inside the accountant's process. The workflow really does pause there until the invoice has been seen.",
];

/** Questions the sheet invites, and the line to answer each with. */
export const DEFENCE: { q: string; a: string }[] = [
  {
    q: "Why is the cash-or-online decision after the payment decision and not before?",
    a: "Because it is a question about a payment, not about an invoice. Until a payment exists there is nothing whose method could be read, so the branch has no answer on the [nothing received yet] side. Asking it earlier would mean asking the customer to commit to a method at encoding time, which the system never does.",
  },
  {
    q: "Why does only one branch update the remaining balance?",
    a: "The other branch has no money on it. Leave Balance Outstanding is the outcome there — the invoice stays open at the amount it already had. The balance changes only when a payment is applied to it, so Update Remaining Balance sits after Generate Receipt, and the merge afterwards only brings the two branches to a single end.",
  },
  {
    q: "Why is one side verified and the other encoded?",
    a: "An online payment arrives on its own, with the customer's reference against it, so the accountant's job is to confirm it is genuine and apply it. Cash reaches the system only when the accountant types it in. Both end at the same receipt, because there is one receipt series over both rails.",
  },
  {
    q: "What happens on an instalment invoice when the balance is still not zero?",
    a: "The sheet is one pass of the process: one payment checked, applied, receipted, balance updated. The next instalment is the next run, and it enters at View Payment List. Drawing a loop back would say the accountant sits in the process until the invoice is fully settled, which is not how the work is done — the accountant checks the payment list when they check it.",
  },
  {
    q: "Where is the customer in this diagram?",
    a: "Two places: View Issued Invoice, which is theirs, and the online payment they make before it appears on the payment list. The performer under each box says which role it belongs to, and the sequence diagram shows the payment crossing the gateway.",
  },
];
