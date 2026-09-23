import { NextResponse } from "next/server";
import { NewsletterPosts } from "@/lib/db/store";
import { SEEDED_SLUGS } from "@/lib/newsletter";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user || (user.role !== "admin" && user.role !== "employee")) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  const title = String(body.title ?? "").trim();
  const excerpt = String(body.excerpt ?? "").trim();
  const bodyText = String(body.body ?? "");
  const category = String(body.category ?? "Field Notes");
  const tags = Array.isArray(body.tags) ? body.tags.map(String) : [];

  if (!title || !excerpt || !bodyText) {
    return NextResponse.json({ ok: false, error: "missing_fields" }, { status: 400 });
  }

  // Posting publishes. It used to save a draft nothing ever read back;
  // now the post lands on the admin's Newsletter page and the public feed
  // the moment this returns, with its comments gathering under it.
  const result = await NewsletterPosts.publish({
    title,
    excerpt,
    body: bodyText,
    category,
    tags,
    author: user.name ?? undefined,
    reserved: SEEDED_SLUGS,
  });
  return NextResponse.json(result);
}
