import { IconLock } from "@/components/icons/Icon";
import { cn } from "@/lib/utils";

/** One block of a Manage profile page — the same card in every role. */
export function ProfileSection({
  title,
  note,
  danger,
  children,
}: {
  title: string;
  note?: string;
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section
      className={cn(
        "rounded-3xl border bg-bone-50 p-6 shadow-soft sm:p-7",
        danger ? "border-maroon-800/25" : "border-cocoa-700/10",
      )}
    >
      <h2 className={cn("font-display text-xl", danger ? "text-maroon-800" : "text-ink-900")}>{title}</h2>
      {note ? <p className="mt-1 text-sm text-ink-400">{note}</p> : null}
      <div className="mt-5">{children}</div>
    </section>
  );
}

/**
 * Details that are shown but can't be changed — the name and the
 * registered email. Drawn as read-only fields, with a lock, so nobody
 * hunts for the edit button.
 */
export function ProfileDetails({ rows }: { rows: { label: string; value: string }[] }) {
  return (
    <dl className="grid gap-4 sm:grid-cols-2">
      {rows.map((r) => (
        <div key={r.label}>
          <dt className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-400">{r.label}</dt>
          <dd className="mt-1.5 flex items-center justify-between gap-3 rounded-2xl border border-cocoa-700/10 bg-bone-100/60 px-4 py-3 text-sm text-ink-900">
            <span className="min-w-0 truncate">{r.value}</span>
            <IconLock aria-label="Can't be changed" className="h-4 w-4 shrink-0 text-ink-400" />
          </dd>
        </div>
      ))}
    </dl>
  );
}
