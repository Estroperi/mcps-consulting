import { NextResponse } from "next/server";
import { NewsletterComments } from "@/lib/db/store";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const slug = new URL(req.url).searchParams.get("slug");
  if (!slug) {
    return NextResponse.json({ ok: false, error: "missing_slug" }, { status: 400 });
  }
  const comments = await NewsletterComments.listForPost(slug);
  return NextResponse.json({ ok: true, comments });
}

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  const post_slug = String(body.post_slug ?? "").trim();
  const author_name = String(body.author_name ?? "").trim();
  const author_email = body.author_email
    ? String(body.author_email).trim()
    : undefined;
  const text = String(body.body ?? "").trim();

  if (!post_slug || !author_name || !text) {
    return NextResponse.json({ ok: false, error: "missing_fields" }, { status: 400 });
  }
  if (text.length > 2000) {
    return NextResponse.json({ ok: false, error: "too_long" }, { status: 400 });
  }

  const result = await NewsletterComments.add({
    post_slug,
    author_name,
    author_email,
    body: text,
  });
  return NextResponse.json(result);
}
