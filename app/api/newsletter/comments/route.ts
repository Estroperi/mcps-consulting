import { NextResponse } from "next/server";
import { NewsletterComments } from "@/lib/db/store";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";

/**
 * Public comments on a newsletter post.
 *
 * GET sends only what the page shows: the masked name ("M***** R."), the
 * comment and its date. It used to send every commenter's full name and
 * email to anyone who asked (found 8 December 2026).
 *
 * POST needs a logged-in account, and the name and email come from that
 * account, never from the request: anyone could post under any name.
 */
function maskName(raw: string): string {
  const parts = raw.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Anonymous";
  const first = parts[0]!;
  const last = parts.length > 1 ? parts[parts.length - 1]! : "";
  const firstMasked = first[0]!.toUpperCase() + "*".repeat(Math.max(first.length - 1, 1));
  return `${firstMasked} ${last ? `${last[0]!.toUpperCase()}.` : "."}`;
}

export async function GET(req: Request) {
  const slug = new URL(req.url).searchParams.get("slug");
  if (!slug) {
    return NextResponse.json({ ok: false, error: "missing_slug" }, { status: 400 });
  }
  const comments = (await NewsletterComments.listForPost(slug)).map((c) => ({
    id: c.id,
    post_slug: c.post_slug,
    author_name: maskName(c.author_name),
    body: c.body,
    created_at: c.created_at,
  }));
  return NextResponse.json({ ok: true, comments });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Log in to leave feedback." }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  const post_slug = String(body.post_slug ?? "").trim();
  const text = String(body.body ?? "").trim();

  if (!post_slug || !text) {
    return NextResponse.json({ ok: false, error: "missing_fields" }, { status: 400 });
  }
  if (text.length > 2000) {
    return NextResponse.json({ ok: false, error: "too_long" }, { status: 400 });
  }

  const result = await NewsletterComments.add({
    post_slug,
    author_name: user.name || user.email.split("@")[0],
    author_email: user.email,
    body: text,
  });
  return NextResponse.json(result);
}
