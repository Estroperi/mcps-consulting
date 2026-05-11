import { NextResponse } from "next/server";
import { ProjectLeads } from "@/lib/db/store";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user || (user.role !== "admin" && user.role !== "employee")) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }
  const leads = await ProjectLeads.list();
  return NextResponse.json({ ok: true, leads });
}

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
  const customerName = String(body.customerName ?? "").trim();
  const customerEmail = String(body.customerEmail ?? "").trim();
  const organization = String(body.organization ?? "").trim();
  const summary = String(body.summary ?? "").trim();

  if (!title || !customerName || !customerEmail || !organization || !summary) {
    return NextResponse.json({ ok: false, error: "missing_fields" }, { status: 400 });
  }

  const result = await ProjectLeads.create({
    title,
    customerName,
    customerEmail,
    organization,
    summary,
    owner: user.name ?? "Coach Tina Sioson",
  });
  return NextResponse.json(result);
}
