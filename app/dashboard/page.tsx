import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * My profile opens on its first section, Bookings. Since the client's draft
 * of 10 October 2026 every part of My profile — Bookings, Learning Hub,
 * Events, Project and Billing, Manage Profile — sits under one band with
 * the customer's counts and project progress (components/account/
 * ProfileShell.tsx), so the old overview page had nothing left to add.
 */
export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard");
  // Staff have their own consoles — /dashboard is for customers only.
  if (user.role === "admin" || user.role === "employee") redirect("/admin");
  if (user.role === "accountant") redirect("/finance");
  redirect("/dashboard/appointments");
}
