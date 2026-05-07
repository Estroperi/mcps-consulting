import "server-only";
import { getServerSupabase } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/db/store";

export type SiteRole = "client" | "employee" | "admin";

export type CurrentUser = {
  id: string;
  email: string;
  name?: string;
  role: SiteRole;
};

/**
 * Resolve the current user + role on the server.
 *
 * - In production (Supabase configured): pulls auth.user + profiles.role.
 * - In demo mode (no Supabase): returns a synthetic admin so the admin
 *   dashboard is browseable for the academic project. The /admin pages
 *   render a banner explaining this so it's never mistaken for prod.
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const sb = getServerSupabase();
  if (!sb) {
    if (!isSupabaseConfigured()) {
      // Demo mode — synthetic admin account so the dashboard is reachable
      // without a real auth provider.
      return {
        id: "demo-admin",
        email: "demo@mcpsconsulting.local",
        name: "Demo Admin",
        role: "admin",
      };
    }
    return null;
  }

  const { data } = await sb.auth.getUser();
  const u = data.user;
  if (!u?.email) return null;

  const { data: profile } = await sb
    .from("profiles")
    .select("role, full_name")
    .eq("id", u.id)
    .maybeSingle();

  return {
    id: u.id,
    email: u.email,
    name: (profile?.full_name as string | undefined) ?? (u.user_metadata?.full_name as string | undefined),
    role: (profile?.role as SiteRole | undefined) ?? "client",
  };
}

export async function requireAdmin(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new Error("UNAUTHENTICATED");
  if (user.role !== "admin" && user.role !== "employee") {
    throw new Error("FORBIDDEN");
  }
  return user;
}
