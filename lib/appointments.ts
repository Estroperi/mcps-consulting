/**
 * How an appointment's status is spoken about, in one place.
 *
 * Deliberately free of `"use client"` and of `server-only`: the calendar
 * (client) and the dashboard pages (server) both read from here, so the
 * word on a pill can never differ from the word in a sentence. A plain
 * function exported from a client module would reach the server pages as
 * a reference proxy rather than a function, which is exactly the bug
 * this file exists to prevent.
 *
 * The vocabulary is the customer's, not the database's: a booking is
 * "approved", not "confirmed", and "declined", not "rejected".
 */

import { hasLapsed } from "@/lib/schedule/preferred";

export type AppointmentTone = {
  label: string;
  /** Background + text, for chips and cells. */
  chip: string;
  dot: string;
  /** One line of plain English about what this state means for them. */
  blurb: string;
};

export const APPOINTMENT_STATUS: Record<string, AppointmentTone> = {
  pending: {
    label: "Pending",
    chip: "bg-amber-100 text-amber-900",
    dot: "bg-amber-500",
    blurb: "Waiting for the team to confirm",
  },
  confirmed: {
    label: "Approved",
    chip: "bg-emerald-100 text-emerald-900",
    dot: "bg-emerald-500",
    blurb: "Locked in — see you then",
  },
  rejected: {
    label: "Declined",
    chip: "bg-cocoa-900 text-cream-50",
    dot: "bg-cocoa-900",
    blurb: "That slot didn't work out",
  },
  cancelled: {
    label: "Cancelled",
    chip: "bg-bone-100 text-ink-400",
    dot: "bg-cocoa-400",
    blurb: "No longer scheduled",
  },
  completed: {
    label: "Completed",
    chip: "bg-maroon-50 text-maroon-800",
    dot: "bg-maroon-700",
    blurb: "This session already happened",
  },
  // Not a stored status: a pending request whose date went by before
  // anyone answered it. See hasLapsed in lib/schedule/preferred.ts.
  expired: {
    label: "Expired",
    chip: "bg-bone-100 text-ink-400",
    dot: "bg-cocoa-400",
    blurb: "The date passed before it was answered — book another time",
  },
};

export function appointmentStatus(status: string): AppointmentTone {
  return APPOINTMENT_STATUS[status] ?? APPOINTMENT_STATUS.pending!;
}

/**
 * The status to show for a booking: its own, except that a pending request
 * whose date has gone by reads "expired" — nobody is still deciding it.
 */
export function bookingStatus(
  b: { status: string; scheduled_at: string; preferred_times?: string[] | null; notes?: string | null },
  now: number = Date.now(),
): string {
  return hasLapsed(b, now) ? "expired" : b.status;
}
