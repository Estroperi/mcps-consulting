import "server-only";
import { getServerSupabase } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/db/store";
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
export async function getCurrentUser(): Promise<CurrentUser | null> {
  // Supabase path
  const sb = getServerSupabase();
  if (sb) {
    const { data } = await sb.auth.getUser();
    const u = data.user;
    if (u?.email) {
      const { data: profile } = await sb
        .from("profiles")
        .select("role, full_name")
        .eq("id", u.id)
        .maybeSingle();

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
    if (session) {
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
 * Project leads are shared ground: admins run the engagement, finance
 * attaches and reads the contract it gets invoiced against. Both
 * consoles hit the same endpoints — the guard is what matters, not the
 * URL prefix they happen to live under.
 */
export function canManageLeads(user: CurrentUser | null): boolean {
  return canAccessAdmin(user) || user?.role === "accountant";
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
