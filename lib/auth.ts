import "server-only";
import { cache } from "react";
import { getServerSupabase } from "@/lib/supabase/server";
import { isSupabaseConfigured, Users } from "@/lib/db/store";
import { getCurrentSession } from "@/lib/auth/session";

export type SiteRole = "client" | "employee" | "admin" | "accountant";

export type CurrentUser = {
  id: string;
  email: string;
  name?: string;
  role: SiteRole;
};

/**
 * Resolve the current user + role on the server.
 *
 * Resolution order:
 *   1. Supabase Auth (when configured) — pulls auth.user + profiles.role.
 *   2. Demo signed-cookie session (lib/auth/session.ts) — used until
 *      Supabase env vars are set. Backed by lib/db/store.ts user table
 *      with three seeded test accounts.
 *   3. null when neither resolves.
 */
/**
 * Asked once per request: a page, its layout and its components all call
 * this, and each call was two round trips to Supabase. React cache()
 * shares the answer within one server render.
 */
export const getCurrentUser = cache(resolveCurrentUser);

async function resolveCurrentUser(): Promise<CurrentUser | null> {
  // Supabase path
  const sb = getServerSupabase();
  if (sb) {
    const { data } = await sb.auth.getUser();
    const u = data.user;
    if (u?.email) {
      // "*" rather than a column list: status only exists once migration
      // 027 has run, and naming a missing column fails the whole read —
      // which would read every admin as a customer.
      const { data: profile } = await sb
        .from("profiles")
        .select("*")
        .eq("id", u.id)
        .maybeSingle();

      // A staff account the consultant deactivated, a customer account
      // they blocked, or a deleted one, is signed out on its next page,
      // not when its token runs out.
      const status = profile?.status as string | undefined;
      if (status === "deactivated" || status === "blocked" || status === "deleted") return null;

      return {
        id: u.id,
        email: u.email,
        name:
          (profile?.full_name as string | undefined) ??
          (u.user_metadata?.full_name as string | undefined),
        role: (profile?.role as SiteRole | undefined) ?? "client",
      };
    }
  }

  // Demo session path
  if (!isSupabaseConfigured()) {
    const session = getCurrentSession();
    if (session && (await Users.isActive(session.user_id))) {
      return {
        id: session.user_id,
        email: session.email,
        name: session.name,
        role: session.role,
      };
    }
  }

  return null;
}

export async function requireAdmin(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new Error("UNAUTHENTICATED");
  if (user.role !== "admin" && user.role !== "employee") {
    throw new Error("FORBIDDEN");
  }
  return user;
}

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new Error("UNAUTHENTICATED");
  return user;
}

/* ─── Finance access ──────────────────────────────────────────────────
 *
 * The accountant is deliberately NOT an admin: they own the books
 * (ledger, receipts, contracts, reports, audit log) and nothing else.
 * The ledger itself is immutable — see lib/db/store.ts. Admins
 * keep finance access because they already had it via /admin/payments —
 * removing it would be a regression for Coach Tina.
 */

/** True when the user may open /finance and action payments. */
export function canAccessFinance(user: CurrentUser | null): boolean {
  return user?.role === "accountant" || user?.role === "admin";
}

/** True when the user may open /admin. */
export function canAccessAdmin(user: CurrentUser | null): boolean {
  return user?.role === "admin" || user?.role === "employee";
}

/**
 * Project leads are shared ground, but not equally.
 *
 * Reading is shared: the accountant has to see the engagement, its
 * documents and its schedule to bill it correctly.
 *
 * Running it is not. Opening an engagement, agreeing how many sessions
 * it buys, marking who attended, attaching the contract and writing up
 * a meeting are all the admin's — they are statements about what the
 * firm agreed and delivered, and the accountant is not the one who
 * agreed or delivered it. The accountant's write access is the ledger:
 * invoices raised against the engagement, and the payments settling
 * them.
 *
 * These were one predicate until the panel pointed out the gap, which
 * meant an accountant could create leads, set meeting plans and record
 * attendance. Nobody had done it; the permission simply said they could.
 */
export function canViewLeads(user: CurrentUser | null): boolean {
  return canAccessAdmin(user) || user?.role === "accountant";
}

/** Create a lead, attach its documents, set its plan, mark attendance. */
export function canEditLeads(user: CurrentUser | null): boolean {
  return canAccessAdmin(user);
}

/**
 * @deprecated Ambiguous — it read as "may touch leads" and granted
 * everything to everyone who could see one. Use canViewLeads for reads
 * and canEditLeads for writes.
 */
export function canManageLeads(user: CurrentUser | null): boolean {
  return canViewLeads(user);
}

export async function requireFinance(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new Error("UNAUTHENTICATED");
  if (!canAccessFinance(user)) throw new Error("FORBIDDEN");
  return user;
}

/** Where a freshly signed-in user belongs. */
export function homeForRole(role: SiteRole): string {
  if (role === "accountant") return "/finance";
  if (role === "admin" || role === "employee") return "/admin";
  return "/dashboard";
}
