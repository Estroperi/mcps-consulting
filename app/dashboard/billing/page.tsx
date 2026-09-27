import { redirect } from "next/navigation";

/**
 * Billing is now half of the Project and Billing tab. The old address
 * stays alive because it is written into notifications already sent —
 * "Payment received", "Payment due" — and those links should still land.
 */
export default function BillingPage() {
  redirect("/dashboard/project");
}
