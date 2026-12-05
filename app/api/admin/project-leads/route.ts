import { NextResponse } from "next/server";
import { ProjectLeads, Audit, Accounts } from "@/lib/db/store";
import { getCurrentUser, canEditLeads } from "@/lib/auth";
import { checkContractPass } from "@/lib/leads/contract-pass";
import { looksLikePaymentTerms } from "@/lib/leads/payment-terms";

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

  // Only on a contract in MCPS's format (client, 28 November 2026). The
  // pass comes from verify-contract when the file passed the format check;
  // without it — no file checked, a file that failed, or a pass made up in
  // the browser — no project is created.
  if (!checkContractPass(body.contractPass)) {
    return NextResponse.json(
      {
        ok: false,
        error: "contract_format",
        message:
          "Attach the signed contract in MCPS's proposal-letter format first. It has to pass the format check before the project can be created.",
      },
      { status: 400 },
    );
  }

  // The contract's details, all required (client, 10 October 2026, from
  // the sample contract): read off it, or encoded when it couldn't be.
  const c = (body.contract ?? {}) as Record<string, unknown>;
  const str = (v: unknown) => String(v ?? "").trim();
  const amount = Number(String(c.investmentAmount ?? "").replace(/[^\d.]/g, ""));
  const contract = {
    contactPerson: str(c.contactPerson),
    contactPosition: str(c.contactPosition),
    companyAddress: str(c.companyAddress),
    proposalDate: isCalendarDate(str(c.proposalDate)) ? str(c.proposalDate) : "",
    investmentAmount: Number.isFinite(amount) && amount > 0 ? amount : null,
    paymentTerms: str(c.paymentTerms),
  };
  if (
    !contract.contactPerson ||
    !contract.contactPosition ||
    !contract.companyAddress ||
    !contract.proposalDate ||
    contract.investmentAmount === null ||
    !contract.paymentTerms
  ) {
    return NextResponse.json({ ok: false, error: "missing_contract_fields" }, { status: 400 });
  }
  if (!looksLikePaymentTerms(contract.paymentTerms)) {
    return NextResponse.json({ ok: false, error: "payment_terms" }, { status: 400 });
  }

  // The customer is picked from the registered users (client, 9 October
  // 2026), so the project lands on an account that can open it. A typed-in
  // address with no account behind it is refused rather than invited.
  const account = (await Accounts.list()).find(
    (a) =>
      a.email.toLowerCase() === customerEmail.toLowerCase() &&
      a.role === "client" &&
      a.status === "active",
  );
  if (!account) {
    return NextResponse.json({ ok: false, error: "not_registered" }, { status: 400 });
  }

  // The date the contract was signed — read from it on upload, or typed
  // in when it couldn't be. Kept as midday in Manila so the calendar date
  // is the same whichever time zone later prints it.
  const signed = String(body.startedAt ?? "").trim();
  const startedAt = isCalendarDate(signed) ? `${signed}T12:00:00+08:00` : undefined;

  const result = await ProjectLeads.create({
    title,
    customerName,
    customerEmail: account.email,
    organization,
    summary,
    owner: user!.name ?? "Coach Tina Sioson",
    startedAt,
    contract,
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

  // Before migration 030 the project opens without the contract's details;
  // the form says so.
  return NextResponse.json({ ok: true, lead: result.lead, contractSaved: result.contractSaved });
}

function isCalendarDate(s: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = new Date(Date.UTC(y, mo - 1, d));
  return y >= 2000 && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d;
}
