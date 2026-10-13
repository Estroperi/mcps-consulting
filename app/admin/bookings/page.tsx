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
          <p className="font-script text-3xl text-maroon-700/80 -rotate-2">
            the calendar,
          </p>
          <h1 className="mt-1 font-display text-display-md text-ink-900">
            Bookings.
          </h1>
          <p className="mt-2 text-sm text-ink-400">
            Click a date to see everything on it at the side. Approve a
            request by picking a time and sending its meeting link, or reject
            it with a reason. Block time you&rsquo;re not available from the
            calendar. Each action notifies the customer automatically.
          </p>
        </header>
      </Reveal>

      <Reveal>
        <BookingsCalendar bookings={all} blocks={blocks} />
      </Reveal>

      <BookingsList bookings={all} />
    </>
  );
}
