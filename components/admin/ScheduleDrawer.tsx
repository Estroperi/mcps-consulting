"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import type { Meeting } from "@/lib/db/store";
import { meetingLabel } from "@/lib/meetings";
import { CalendarPopover, SESSION_HOURS, hourLabel } from "@/components/ui/CreamCalendar";
import { manilaHHMM, manilaYmd } from "@/lib/time/manila";

export { SESSION_HOURS, hourLabel };

/** The plan's sessions by day, with their hours — what a new date must not clash with. */
export function takenHours(meetings: Meeting[], exceptId?: string): Map<string, number[]> {
  const map = new Map<string, number[]>();
  for (const m of meetings) {
    if (!m.scheduledAt || m.id === exceptId) continue;
    const k = manilaYmd(m.scheduledAt);
    map.set(k, [...(map.get(k) ?? []), Number(manilaHHMM(m.scheduledAt).slice(0, 2))]);
  }
  return map;
}

/**
 * A pop-up calendar for one session's date and time.
 *
 * The client asked (9 October 2026) for each "Set a schedule first" in the
 * Session Tracker to be clickable, and then (10 October) for it to open as
 * a pop-up calendar, like a date picker, rather than a panel at the side:
 * it opens against the button that was clicked — a month, then the
 * session times for the picked day, then Set. The calendar itself is the
 * shared one in components/ui/CreamCalendar.tsx.
 */
export function SchedulePopover({
  leadId,
  meeting,
  meetings,
  anchor,
  onClose,
}: {
  leadId: string;
  meeting: Meeting;
  /** The whole plan — so the calendar marks the other sessions' days. */
  meetings: Meeting[];
  /** Where the clicked button is on screen. */
  anchor: DOMRect | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const taken = React.useMemo(() => takenHours(meetings, meeting.id), [meetings, meeting.id]);

  async function confirm(day: string, hour: number | null) {
    if (hour === null) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/project-leads/${leadId}/meetings/${meeting.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "schedule",
          scheduledAt: `${day}T${String(hour).padStart(2, "0")}:00:00+08:00`,
        }),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string };
      if (!res.ok || !j.ok) {
        setError(j.message ?? "Couldn't set that schedule.");
        return;
      }
      router.refresh();
      onClose();
    } catch {
      setError("Network error.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <CalendarPopover
      anchor={anchor}
      onClose={onClose}
      eyebrow={meetingLabel(meeting)}
      label={`Set a schedule for ${meetingLabel(meeting)}`}
      value={{
        day: meeting.scheduledAt ? manilaYmd(meeting.scheduledAt) : null,
        hour: meeting.scheduledAt ? Number(manilaHHMM(meeting.scheduledAt).slice(0, 2)) : null,
      }}
      withTime
      minDay={manilaYmd()}
      taken={taken}
      busy={busy}
      error={error}
      onConfirm={confirm}
    />
  );
}
