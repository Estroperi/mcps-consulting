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
} from "@/lib/clairea/documents";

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

  if (await isAiEnabled()) {
    analysis = await analyzeWithClaude({
      filename: file.name,
      mimeType,
      buffer: buf,
      declared: "contract",
      baseline: analysis,
    });
  }

  // Only worth reading a session count out of something that reads like
  // a contract. Pulling "6 workshops" out of a proposal would seed the
  // plan from a document nobody has signed.
  const { text, error: readError } = await extractText(buf, mimeType, file.name);
  const meetings =
    analysis.label === "contract" ? extractMeetingCount(text) : null;
  // The signing date, read the same way and for the same reason: it is
  // the engagement's date started.
  const signedDate =
    analysis.label === "contract" ? extractSignedDate(text) : null;
  // Who it's with and what it's called. Read whatever the verdict, since
  // the admin can overrule it ("It is a contract — continue anyway") and
  // the form fills in from these either way; an empty answer means the
  // admin encodes them by hand.
  const details = extractContractDetails(text);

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
  });
}
