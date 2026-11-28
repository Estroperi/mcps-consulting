import { cn } from "@/lib/utils";

/**
 * The "New" sticker a freshly published course wears for its first week:
 * a small tag stuck on slightly crooked at the top-left of the course's
 * cover, the way the client sketched it. Same element on the admin's
 * catalog list and the customer's Learning Hub, so the two sides agree
 * on what's new. Whether to show it is decided by the caller from the
 * publish date (lib/courses.ts) — this only draws it.
 */
export function NewSticker({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "pointer-events-none z-10 inline-block -rotate-[10deg] rounded-md bg-gold-500 px-2 py-0.5 text-[0.7rem] font-extrabold uppercase tracking-[0.1em] text-cocoa-900 shadow-soft ring-2 ring-cream-50",
        className,
      )}
    >
      New
    </span>
  );
}
