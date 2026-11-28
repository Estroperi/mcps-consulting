"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

type State = {
  ai_enabled: boolean;
  has_key: boolean;
  effective: boolean;
};

/**
 * The kill switch for the optional Claude layer.
 *
 * Off is the resting state and the safe one: with this off, every
 * document is classified by the rule engine in lib/clairea/documents.ts,
 * which needs no key, costs nothing, and answers the same way every time.
 * Turning it on adds a model pass on top of those rules — it never
 * replaces them, so switching back is a downgrade in depth rather than a
 * loss of function.
 *
 * Written so the *off* action is the easy one. Turning it on is a
 * deliberate two-state confirm; turning it off is a single click that
 * takes effect within seconds, because that is the direction you want to
 * be frictionless when something is going wrong.
 */
export function AiLayerSwitch({ initial }: { initial: State }) {
  const router = useRouter();
  const [state, setState] = React.useState<State>(initial);
  const [busy, setBusy] = React.useState(false);
  const [confirming, setConfirming] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function set(next: boolean) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/settings/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ai_enabled: next }),
      });
      const j = (await res.json().catch(() => ({}))) as Partial<State> & {
        ok?: boolean;
      };
      if (!res.ok || !j.ok) {
        setError("Couldn’t save. Try again.");
        return;
      }
      setState({
        ai_enabled: Boolean(j.ai_enabled),
        has_key: Boolean(j.has_key),
        effective: Boolean(j.effective),
      });
      setConfirming(false);
      router.refresh();
    } catch {
      setError("Network error.");
    } finally {
      setBusy(false);
    }
  }

  const live = state.effective;

  return (
    <article className="card p-6 md:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-xl text-ink-900">
              Document AI layer
            </h2>
            <span
              className={cn(
                "rounded-full px-2.5 py-0.5 text-[0.6rem] font-bold uppercase tracking-[0.18em] ring-1",
                live
                  ? "bg-maroon-800 text-cream-50 ring-maroon-800"
                  : "bg-bone-100 text-cocoa-700 ring-cocoa-700/15",
              )}
            >
              {live ? "Claude on" : "Rules only"}
            </span>
          </div>

          <p className="mt-2 max-w-xl text-sm text-ink-400">
            {live
              ? "Claude reads uploaded documents and writes meeting drafts. Emails, phone numbers and ID numbers are removed before anything is sent. You can edit every draft before it reaches a client."
              : "Uploaded documents are classified by the rule engine alone — no key, no cost, same answer every time."}
          </p>
        </div>

        {/* The switch itself. When it's on, the button is the off button —
            one click, no confirm, because pulling it is the action that
            should never be slowed down. */}
        {live ? (
          <button
            type="button"
            onClick={() => set(false)}
            disabled={busy}
            className="btn-primary shrink-0"
          >
            {busy ? "Turning off…" : "Turn off — back to rules"}
          </button>
        ) : state.has_key ? (
          confirming ? (
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => set(true)}
                disabled={busy}
                className="btn-primary"
              >
                {busy ? "Turning on…" : "Yes, turn it on"}
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                disabled={busy}
                className="rounded-full px-3 py-2 text-sm text-ink-400 transition hover:text-ink-900"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="shrink-0 rounded-full border border-cocoa-700/25 px-4 py-2 text-sm text-ink-900 transition hover:border-maroon-700/50"
            >
              Turn on Claude
            </button>
          )
        ) : null}
      </div>

      {/* A switch that silently does nothing is worse than one that isn't
          there, so an absent key is stated rather than left to be
          discovered by turning it on and seeing no change. */}
      {!state.has_key ? (
        <p className="mt-4 rounded-2xl border border-dashed border-cocoa-700/20 bg-bone-50/60 p-3.5 text-xs text-ink-400">
          <span className="font-semibold text-ink-900">
            No API key configured.
          </span>{" "}
          Set <code className="text-[0.7rem]">ANTHROPIC_API_KEY</code> and
          redeploy before this can be switched on. Until then the rule engine
          runs, and everything works.
        </p>
      ) : null}

      {confirming && state.has_key ? (
        <motion.p
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-4 rounded-2xl border border-maroon-700/30 bg-maroon-50 p-3.5 text-xs text-ink-900"
        >
          From now on, the text of uploaded documents and your meeting notes
          is sent to Anthropic&apos;s Claude, with emails, phone numbers and ID or
          account numbers removed first. Anthropic does not train on it. Each
          use is billed to your account. You can switch back at any time
          without losing anything.
        </motion.p>
      ) : null}

      {error ? (
        <p className="mt-3 text-xs text-maroon-800">{error}</p>
      ) : null}
    </article>
  );
}
