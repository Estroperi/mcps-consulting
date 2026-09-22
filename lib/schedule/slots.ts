/**
 * The bookable day, in one place.
 *
 * 8:00 AM – 5:00 PM PHT, every 30 minutes, lunch from noon to 1:00 PM
 * skipped. The last slot is 4:30 PM so a session wraps by 5:00.
 *
 * The slot picker draws these, and the month grid uses the same list to
 * decide whether a day has anything left on it — which is why it lives
 * here and not inside either. With two copies, a slot added to one would
 * leave a day looking full on the calendar while the picker still
 * offered a time on it.
 */
export const BOOKABLE_SLOTS = [
  "08:00", "08:30", "09:00", "09:30", "10:00", "10:30",
  "11:00", "11:30",
  "13:00", "13:30", "14:00", "14:30", "15:00", "15:30",
  "16:00", "16:30",
] as const;

/** True when every bookable slot is either taken or blocked off. */
export function isDayFull(unavailable: Iterable<string>): boolean {
  const off = new Set(unavailable);
  return BOOKABLE_SLOTS.every((s) => off.has(s));
}
