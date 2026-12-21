"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

type Connection = {
  google_email: string;
  takes_bookings: boolean;
  status: "connected" | "reconnect";
  last_error?: string | null;
} | null;

const BANNERS: Record<string, { ok: boolean; text: string }> = {
  connected: { ok: true, text: "Google Calendar is connected." },
  cancelled: { ok: false, text: "You cancelled the connection, so nothing changed." },
  expired: { ok: false, text: "That sign-in took too long. Please try connecting again." },
  "missing-scopes": {
    ok: false,
    text: "Google did not get all the permissions it needs. Please connect again and tick every box.",
  },
  "not-set-up": { ok: false, text: "The Google keys are not added to the site yet." },
  "no-table": { ok: false, text: "Run migration 034 in Supabase first." },
  failed: { ok: false, text: "Something went wrong while connecting. Please try again." },
};

const LINK_BTN =
  "inline-flex items-center rounded-full bg-maroon-800 px-5 py-2.5 text-sm font-medium text-cream-50 transition hover:bg-maroon-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-maroon-700/30";

/** Manage profile: link this consultant's Google Calendar. */
export function GoogleCalendarCard({
  ready,
  connection,
  gcal,
}: {
  ready: boolean;
  connection: Connection;
  gcal?: string;
}) {
  const router = useRouter();
  const [takes, setTakes] = React.useState(connection?.takes_bookings ?? true);
  const [busy, setBusy] = React.useState(false);
  const [confirming, setConfirming] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    setTakes(connection?.takes_bookings ?? true);
  }, [connection?.takes_bookings]);

  const banner = gcal ? BANNERS[gcal] : undefined;

  async function post(body: Record<string, unknown>): Promise<boolean> {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/gcal/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.ok) {
        setError(j?.error ?? "That did not save. Please try again.");
        return false;
      }
      router.refresh();
      return true;
    } catch {
      setError("Network error. Check your connection.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function toggle(on: boolean) {
    setTakes(on);
    if (!(await post({ action: "takes_bookings", on }))) setTakes(!on);
  }

  async function disconnect() {
    if (await post({ action: "disconnect" })) setConfirming(false);
  }

  return (
    <div className="space-y-4">
      {banner ? (
        <p
          role="status"
          className={
            banner.ok
              ? "rounded-2xl bg-maroon-50 px-4 py-3 text-sm text-maroon-800"
              : "rounded-2xl bg-gold-500/15 px-4 py-3 text-sm text-cocoa-900"
          }
        >
          {banner.text}
        </p>
      ) : null}

      {!ready ? (
        <p className="text-sm text-ink-700">
          Google Calendar is not switched on yet. The site owner still has to add the Google keys.
        </p>
      ) : !connection ? (
        <>
          <p className="text-sm text-ink-700">
            Connect your calendar and your busy times close those slots for customers. When you
            approve a booking, we make a Google Meet link on your calendar and invite the customer.
          </p>
          <a href="/api/gcal/connect" className={LINK_BTN}>
            Connect Google Calendar
          </a>
        </>
      ) : connection.status === "reconnect" ? (
        <>
          <p className="rounded-2xl bg-gold-500/15 px-4 py-3 text-sm text-cocoa-900">
            Google needs you to sign in again for {connection.google_email}.
            {connection.last_error ? ` ${connection.last_error}` : ""}
          </p>
          <a href="/api/gcal/connect" className={LINK_BTN}>
            Reconnect
          </a>
        </>
      ) : (
        <>
          <p className="text-sm text-ink-900">
            Connected as <strong className="font-semibold">{connection.google_email}</strong>
          </p>
          <label className="flex items-start gap-3 text-sm text-ink-900">
            <input
              type="checkbox"
              checked={takes}
              disabled={busy}
              onChange={(e) => void toggle(e.target.checked)}
              className="mt-0.5 h-5 w-5 rounded border-cocoa-700/30 accent-maroon-800"
            />
            <span>My busy times close booking slots</span>
          </label>
          {confirming ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-ink-700">Disconnect Google Calendar?</span>
              <button
                type="button"
                onClick={() => void disconnect()}
                disabled={busy}
                className="rounded-full bg-cocoa-900 px-4 py-2 text-sm font-medium text-cream-50 disabled:opacity-50"
              >
                {busy ? "Disconnecting…" : "Yes, disconnect"}
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                disabled={busy}
                className="rounded-full border border-cocoa-700/15 bg-white px-4 py-2 text-sm font-medium text-cocoa-700 disabled:opacity-50"
              >
                Keep it
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="rounded-full border border-maroon-800/40 bg-white px-4 py-2 text-sm font-medium text-maroon-800 transition hover:border-maroon-800"
            >
              Disconnect
            </button>
          )}
        </>
      )}

      {error ? (
        <p role="alert" className="text-sm text-maroon-800">
          {error}
        </p>
      ) : null}
    </div>
  );
}
