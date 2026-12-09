"use client";

import { PASSWORD_RULES } from "@/lib/accounts";
import { cn } from "@/lib/utils";

/**
 * The password requirements, ticked off as the person types. Shown under
 * every field where a new password is chosen (sign-up, reset, change,
 * and the admin's temporary password), so the rules are known before
 * pressing the button, not after an error.
 *
 * Point the password input's aria-describedby at `id` so screen readers
 * read the list with the field; each line also says "done" or "still
 * needed" in words, not only by colour.
 */
export function PasswordChecklist({ id, password }: { id: string; password: string }) {
  return (
    <div id={id} className="rounded-2xl border border-cocoa-700/10 bg-bone-50 px-4 py-3">
      <p className="text-xs font-semibold text-ink-700">Your password needs</p>
      <ul className="mt-1.5 grid gap-1">
        {PASSWORD_RULES.map((r) => {
          const ok = r.ok(password);
          return (
            <li
              key={r.id}
              className={cn(
                "flex items-center gap-2 text-xs transition-colors",
                ok ? "text-maroon-800" : "text-ink-400",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "grid h-4 w-4 shrink-0 place-items-center rounded-full border text-[0.6rem] font-bold leading-none",
                  ok ? "border-maroon-700 bg-maroon-700 text-cream-50" : "border-cocoa-700/30",
                )}
              >
                {ok ? "✓" : ""}
              </span>
              <span>
                {r.label}
                <span className="sr-only">{ok ? ": done" : ": still needed"}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
