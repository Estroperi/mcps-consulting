import type { Metadata } from "next";
import { requireMember } from "@/lib/auth/members";

export const metadata: Metadata = { title: "Book an Appointment" };

// Who is asking decides whether the page shows at all.
export const dynamic = "force-dynamic";

/** Appointment is for signed-in customers only (lib/auth/members.ts). */
export default async function ScheduleLayout({ children }: { children: React.ReactNode }) {
  await requireMember("/schedule");
  return <>{children}</>;
}
