import { NextResponse } from "next/server";
import { NewsletterDrafts } from "@/lib/db/store";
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

  if (!title || !excerpt || !bodyText) {
    return NextResponse.json({ ok: false, error: "missing_fields" }, { status: 400 });
  }

  const result = await NewsletterDrafts.create({
    title,
    excerpt,
    body: bodyText,
    category,
  });
  return NextResponse.json(result);
}
