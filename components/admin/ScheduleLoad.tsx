import Link from "next/link";
import { cn } from "@/lib/utils";
import type { ConsultantLoad, DayLoad } from "@/lib/gcal/schedule";

const SLOTS = 16;
const MINUTES = 480;

type Level = "open" | "filling" | "packed";

function levelOf(busyMinutes: number): Level {
  const pct = (busyMinutes / MINUTES) * 100;
  return pct >= 80 ? "packed" : pct >= 40 ? "filling" : "open";
}

const STYLE: Record<Level, string> = {
  open: "border-cocoa-700/10 bg-bone-100 text-cocoa-900",
  filling: "border-gold-500/50 bg-gold-500/25 text-cocoa-900",
  packed: "border-maroon-800 bg-maroon-800 text-cream-50",
};

const LABEL: Record<Level, string> = { open: "Open", filling: "Filling up", packed: "Packed" };

/** "2026-12-21" is already a Manila date, so read it as UTC noon to name the weekday. */
function parts(day: string) {
  const d = new Date(`${day}T12:00:00Z`);
  return {
    weekday: d.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }),
    date: d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }),
  };
}

function Cell({ d }: { d: DayLoad }) {
  const level = levelOf(d.busyMinutes);
  const { weekday, date } = parts(d.day);
  const open = d.openSlots.length;
  const tip = d.blocks.length
    ? `Busy: ${d.blocks.map((b) => `${b.start} to ${b.end}`).join(", ")}`
    : "Nothing busy";
  return (
    <li
      title={tip}
      aria-label={`${weekday} ${date}, ${LABEL[level]}, ${open} of ${SLOTS} slots open. ${tip}`}
      className={cn("rounded-xl border px-2 py-2 text-center", STYLE[level])}
    >
      <p className="text-[0.7rem] font-semibold uppercase tracking-[0.08em] opacity-80">{weekday}</p>
      <p className="text-sm font-medium">{date}</p>
      <p className="mt-1 text-[0.7rem] leading-tight">
        {open} of {SLOTS} slots open
      </p>
    </li>
  );
}

/** How packed each connected consultant's next two weeks are. */
export function ScheduleLoad({ load }: { load: ConsultantLoad[] }) {
  return (
    <section aria-labelledby="schedule-load" className="mt-8">
      <h2 id="schedule-load" className="font-display text-xl text-ink-900">
        Consultant schedules (next 14 days)
      </h2>

      {load.length === 0 ? (
        <p className="mt-3 text-sm text-ink-400">
          Nobody has connected a calendar yet. Connect yours in{" "}
          <Link href="/admin/manage-profile" className="text-maroon-800 underline">
            Manage profile, Google Calendar
          </Link>
          .
        </p>
      ) : (
        <>
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-700" aria-label="Legend">
            {(["open", "filling", "packed"] as Level[]).map((l) => (
              <li key={l} className="inline-flex items-center gap-1.5">
                <span className={cn("inline-block h-3.5 w-3.5 rounded border", STYLE[l])} aria-hidden />
                {LABEL[l]}
                {l === "open" ? " (under 40% busy)" : l === "filling" ? " (40 to 80%)" : " (80% or more)"}
              </li>
            ))}
          </ul>

          <div className="mt-4 space-y-5">
            {load.map((c) => (
              <div key={c.user_id} className="rounded-2xl border border-cocoa-700/10 bg-bone-50 p-4">
                <p className="font-medium text-ink-900">
                  {c.name}
                  <span className="ml-2 text-xs font-normal text-ink-400">{c.google_email}</span>
                </p>
                {c.status === "connected" && c.days.length > 0 ? (
                  <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                    {c.days.map((d) => (
                      <Cell key={d.day} d={d} />
                    ))}
                  </ul>
                ) : (
                  <p role="alert" className="mt-3 rounded-xl bg-gold-500/15 px-4 py-3 text-sm text-cocoa-900">
                    {c.status === "reconnect"
                      ? "This calendar needs to be reconnected, so we can't show this schedule. It is not free, just unknown."
                      : "We couldn't read this calendar right now, so we can't show this schedule. It is not free, just unknown."}
                  </p>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
