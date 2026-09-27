import { NextResponse } from "next/server";
import { ProjectLeads, Audit } from "@/lib/db/store";
import { getCurrentUser, canEditLeads } from "@/lib/auth";

export const runtime = "nodejs";

/**
 * Shared by the Admin and Finance consoles — see canEditLeads().
 * Finance needs to open leads because the contract it invoices against
 * lives on the lead.
 */

export async function GET() {
  const user = await getCurrentUser();
  if (!canEditLeads(user)) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }
  const leads = await ProjectLeads.list();
  return NextResponse.json({ ok: true, leads });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!canEditLeads(user)) {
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

  // The date the contract was signed — read from it on upload, or typed
  // in when it couldn't be. Kept as midday in Manila so the calendar date
  // is the same whichever time zone later prints it.
  const signed = String(body.startedAt ?? "").trim();
  const startedAt = isCalendarDate(signed) ? `${signed}T12:00:00+08:00` : undefined;

  const result = await ProjectLeads.create({
    title,
    customerName,
    customerEmail,
    organization,
    summary,
    owner: user!.name ?? "Coach Tina Sioson",
    startedAt,
  });

  await Audit.log({
    actor_name: user!.name ?? user!.email,
    actor_email: user!.email,
    actor_role: user!.role,
    action: "lead.created",
    entity_kind: "lead",
    entity_id: result.lead.id,
    summary: `Opened project lead “${title}” for ${organization}.`,
    meta: { customer: customerName, customer_email: customerEmail },
  });

  return NextResponse.json(result);
}

function isCalendarDate(s: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = new Date(Date.UTC(y, mo - 1, d));
  return y >= 2000 && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d;
}
