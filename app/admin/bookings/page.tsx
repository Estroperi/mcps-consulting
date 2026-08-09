import type { Metadata } from "next";
import { Bookings, ScheduleBlocks } from "@/lib/db/store";
import { BookingRow } from "@/components/admin/BookingRow";
import { BookingsCalendar } from "@/components/admin/BookingsCalendar";
import { ScheduleBlocker } from "@/components/admin/ScheduleBlocker";
import { Reveal } from "@/components/ui/Reveal";

export const metadata: Metadata = { title: "Admin · Bookings" };
export const dynamic = "force-dynamic";

export default async function AdminBookingsPage() {
  const [all, blocks] = await Promise.all([
    Bookings.listAll(),
    ScheduleBlocks.listUpcoming(),
  ]);

  const upcoming = all.filter((b) => new Date(b.scheduled_at) >= new Date());
  const past = all.filter((b) => new Date(b.scheduled_at) < new Date());

  const counts = {
    pending: all.filter((b) => b.status === "pending").length,
    confirmed: all.filter((b) => b.status === "confirmed").length,
    rejected: all.filter((b) => b.status === "rejected").length,
    completed: all.filter((b) => b.status === "completed").length,
  };

  return (
    <>
      <Reveal>
        <header className="mb-8 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-script text-3xl text-maroon-700/80 -rotate-2">
              the calendar,
            </p>
            <h1 className="mt-1 font-display text-display-md text-ink-900">
              Bookings.
            </h1>
            <p className="mt-2 text-sm text-ink-400">
              Approve, decline with a reason, or block time you&rsquo;re not
              available for. Each action notifies the client automatically.
            </p>
            <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-maroon-50 px-3 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.22em] text-maroon-800">
              Working hours · Mon–Fri · 8:00 AM – 5:00 PM PHT
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs text-ink-400">
            <Tag value={counts.pending} label="pending" tone="gold" />
            <Tag value={counts.confirmed} label="confirmed" tone="maroon" />
            <Tag value={counts.completed} label="completed" tone="ink" />
            <Tag value={counts.rejected} label="rejected" tone="dark" />
          </div>
        </header>
      </Reveal>

      <Reveal>
        <BookingsCalendar bookings={all} blocks={blocks} />
      </Reveal>

      <Reveal>
        <ScheduleBlocker blocks={blocks} />
      </Reveal>

      <Reveal>
        <h2 className="mt-12 font-display text-xl text-ink-900">
          Upcoming · {upcoming.length}
        </h2>
        <div className="mt-4 space-y-3">
          {upcoming.length === 0 ? (
            <Empty text="No upcoming bookings." />
          ) : (
            upcoming.map((b) => <BookingRow key={b.id} booking={b} />)
          )}
        </div>
      </Reveal>

      {past.length > 0 ? (
        <Reveal>
          <h2 className="mt-12 font-display text-xl text-ink-900">
            Past · {past.length}
          </h2>
          <div className="mt-4 space-y-3 opacity-90">
            {past.slice(0, 25).map((b) => (
              <BookingRow key={b.id} booking={b} />
            ))}
          </div>
        </Reveal>
      ) : null}
    </>
  );
}

function Tag({
  value,
  label,
  tone,
}: {
  value: number;
  label: string;
  tone: "gold" | "maroon" | "ink" | "dark";
}) {
  const tones = {
    gold: "bg-gold-500/15 text-cocoa-900",
    maroon: "bg-maroon-50 text-maroon-800",
    ink: "bg-bone-100 text-cocoa-700",
    dark: "bg-cocoa-900 text-cream-50",
  } as const;
  return (
    <span
      className={`rounded-full px-3 py-1 text-[0.65rem] font-bold uppercase tracking-[0.18em] ${tones[tone]}`}
    >
      {value} {label}
    </span>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="rounded-3xl border-2 border-dashed border-maroon-700/20 bg-bone-50/60 p-10 text-center">
      <p className="font-script text-2xl text-maroon-700/80 -rotate-2">{text}</p>
    </div>
  );
}
