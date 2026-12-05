import type { Metadata } from "next";
import { Bookings, ScheduleBlocks } from "@/lib/db/store";
import { BookingsCalendar } from "@/components/admin/BookingsCalendar";
import { BookingsList } from "@/components/admin/BookingsList";
import { Reveal } from "@/components/ui/Reveal";

export const metadata: Metadata = { title: "Consultant · Bookings" };
export const dynamic = "force-dynamic";

/**
 * The calendar on top — with blocking time built into it — and the
 * requests under it, sorted by status. Each pending request is answered
 * from its own row: pick a time and send the link to approve, or reject
 * with a reason. See components/admin/BookingRow.tsx.
 */
export default async function AdminBookingsPage() {
  const [all, blocks] = await Promise.all([
    Bookings.listAll(),
    ScheduleBlocks.listUpcoming(),
  ]);

  return (
    <>
      <Reveal>
        <header className="mb-6">
          <h1 className="mt-1 font-display text-display-md text-ink-900">
            Bookings.
          </h1>
        </header>
      </Reveal>

      <Reveal>
        <BookingsCalendar bookings={all} blocks={blocks} />
      </Reveal>

      <BookingsList bookings={all} />
    </>
  );
}
