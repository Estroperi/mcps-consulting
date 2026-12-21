import type { Metadata } from "next";
import { Bookings, ScheduleBlocks } from "@/lib/db/store";
import { BookingsCalendar } from "@/components/admin/BookingsCalendar";
import { BookingsList } from "@/components/admin/BookingsList";
import { ScheduleLoad } from "@/components/admin/ScheduleLoad";
import { Reveal } from "@/components/ui/Reveal";
import { gcalReady, scheduleLoad } from "@/lib/gcal/schedule";
import { CalendarConnections } from "@/lib/gcal/connections";

export const metadata: Metadata = { title: "Consultant · Bookings" };
export const dynamic = "force-dynamic";

/**
 * The calendar on top — with blocking time built into it — and the
 * requests under it, sorted by status. Each pending request is answered
 * from its own row: pick a time and send the link to approve, or reject
 * with a reason. See components/admin/BookingRow.tsx.
 */
export default async function AdminBookingsPage() {
  const ready = gcalReady();
  const [all, blocks, load, conns] = await Promise.all([
    Bookings.listAll(),
    ScheduleBlocks.listUpcoming(),
    ready ? scheduleLoad(14).catch(() => []) : Promise.resolve([]),
    ready ? CalendarConnections.list().catch(() => []) : Promise.resolve([]),
  ]);
  const meetReady = ready && conns.some((c) => c.status === "connected");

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

      {ready ? <ScheduleLoad load={load} /> : null}

      <BookingsList bookings={all} gcalReady={meetReady} />
    </>
  );
}
