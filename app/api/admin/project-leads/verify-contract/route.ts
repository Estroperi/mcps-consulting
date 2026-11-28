import { NextResponse } from "next/server";
import { isAiEnabled } from "@/lib/db/store";
import { getCurrentUser, canEditLeads } from "@/lib/auth";
import {
  classifyByRules,
  analyzeWithClaude,
  extractText,
  extractMeetingCount,
  extractSignedDate,
  extractContractDetails,
  extractProposalDetails,
  describeProject,
  draftDescriptionWithClaude,
} from "@/lib/clairea/documents";
import { readContractFormat } from "@/lib/clairea/contract-format-ai";
import { fileHash, issueContractPass } from "@/lib/leads/contract-pass";

export const runtime = "nodejs";

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

/**
 * Check a file before a lead exists.
 *
 * Deliberately creates nothing. The contract is what an engagement is
 * built on — the session count comes out of it, invoices are raised
 * against it — so it is checked while the admin can still swap the file,
 * not after a lead has been created around the wrong one.
 *
 * Nothing is stored here; the bytes are read, judged, and dropped.
 */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!canEditLeads(user)) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ ok: false, error: "no_file" }, { status: 400 });
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ ok: false, error: "too_large" }, { status: 413 });
  }

  const buf = Buffer.from(await file.arrayBuffer());
  const mimeType = file.type || "application/octet-stream";

  // Declared as a contract, because that is what this slot is for — so a
  // file that reads as something else comes back carrying a mismatch.
  let analysis = await classifyByRules({
    filename: file.name,
    mimeType,
    buffer: buf,
    declared: "contract",
  });

  const ai = await isAiEnabled();
  if (ai) {
    analysis = await analyzeWithClaude({
      filename: file.name,
      mimeType,
      buffer: buf,
      declared: "contract",
      baseline: analysis,
    });
  }

  // Everything is read whatever the verdict (client, 10 October 2026: no
  // more "this doesn't look like a contract" — MCPS's contracts are signed
  // proposal letters, which the classifier calls proposals). What can't be
  // read comes back empty and the form asks the admin to encode it.
  const { text, error: readError } = await extractText(buf, mimeType, file.name);
  // MCPS's format or no project (client, 28 November 2026): judged on
  // how close the letter is to the Twinbee proposal letter, not on exact
  // wording. A pass is signed for this exact file; the create route asks
  // for it, so the form can't be skipped.
  const format = await readContractFormat(text, ai);
  const contractPass = format.ok ? issueContractPass(fileHash(buf)) : null;

  const proposal = extractProposalDetails(text);
  // The interventions' session count when the letter lists them; the
  // plainly-stated forms ("ten (10) sessions") otherwise.
  const meetings = proposal.sessions
    ? {
        count: proposal.sessions.count,
        evidence: proposal.sessions.items.join("; "),
        confidence: "medium" as const,
      }
    : extractMeetingCount(text);
  // The signing date — "Agreed and Approved by Date: ___" is usually
  // blank on the scanned copy, and then the admin enters it.
  const signedDate = extractSignedDate(text);
  const details = extractContractDetails(text);
  // The paragraph under the project's name, in the XYZ Company shape the
  // client asked every project to have (11 October 2026): Claude's when the
  // AI layer is on, the letter's own lists otherwise.
  let description = describeProject(proposal, text);
  if (ai && text.trim()) {
    const drafted = await draftDescriptionWithClaude(text, description?.value ?? null);
    if (drafted) description = { value: drafted, evidence: "drafted by the AI from the contract" };
  }

  return NextResponse.json({
    ok: true,
    // Why the text couldn't be read, when it couldn't. Admin-only route,
    // and the alternative is a console that says "unreadable" with no way
    // to tell a scanned page from a broken parser.
    readError,
    analysis,
    // Null means "couldn't read a number" — the form asks rather than
    // defaulting, because this becomes the denominator of every
    // percentage on the engagement.
    meetings,
    // Null again means "couldn't read it": the form says so and the admin
    // enters the date.
    signedDate,
    details,
    proposal,
    description,
    format,
    contractPass,
    /** Nothing readable at all: a scan or a photo. */
    unreadable: !text.trim(),
  });
}
