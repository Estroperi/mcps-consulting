"use client";

import * as React from "react";
import { CourseCodeDialog } from "@/components/learning/CourseCodeDialog";
import type { PendingSessionCode } from "@/lib/learning/access";
import { formatManila } from "@/lib/time/manila";

/**
 * The pop-up an enrolled employee gets once their session is marked held
 * (client, 11 October 2026): names on the roster → the consultant gives
 * the code → the employee types it here → the course opens, and that is
 * their attendance. "Later" puts it away until the next visit.
 */
export function SessionCodePrompt({ pending }: { pending: PendingSessionCode[] }) {
  const first = pending[0];
  const key = first ? `mcps:code-prompt-later:${first.meetingId}` : "";
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    if (!first) return;
    let later = false;
    try {
      later = window.sessionStorage.getItem(key) === "1";
    } catch {
      /* storage blocked — ask anyway */
    }
    if (!later) setOpen(true);
  }, [first, key]);

  const close = React.useCallback(() => {
    setOpen(false);
    try {
      window.sessionStorage.setItem(key, "1");
    } catch {
      /* nothing to remember it in */
    }
  }, [key]);

  if (!first) return null;
  const when = first.heldAt ? formatManila(first.heldAt, { month: "long", day: "numeric" }) : null;
  return (
    <CourseCodeDialog
      open={open}
      course={null}
      onClose={close}
      intro={
        <>
          Your <span className="font-medium text-ink-900">{first.label}</span> of{" "}
          <span className="font-medium text-ink-900">{first.projectTitle}</span>
          {when ? ` on ${when}` : ""} was held. Enter the code your consultant gave you to open the
          course — it also records your attendance.
          {pending.length > 1 ? ` (${pending.length - 1} more session${pending.length > 2 ? "s" : ""} after this one.)` : ""}
        </>
      }
    />
  );
}
