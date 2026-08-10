import { LiveRefresh } from "@/components/ui/LiveRefresh";

export const dynamic = "force-dynamic";

/**
 * Shell for the customer's own views.
 *
 * Exists for one reason: everything a customer watches here is decided
 * by someone else. The team approves an appointment, finance records a
 * cash payment against an invoice — and the customer's screen goes on
 * saying "pending" or showing the old balance until they reload. This
 * keeps the page current on its own.
 */
export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <LiveRefresh />
      {children}
    </>
  );
}
