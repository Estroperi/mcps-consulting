import { storeMode } from "@/lib/db/store";
import { IconShield } from "@/components/icons/Icon";

/**
 * Warns when the app is running on the memory-backed demo store.
 *
 * On Vercel the filesystem is read-only, so the demo store lives in
 * module memory — and Next.js runs API routes and page renders as
 * separate serverless functions with separate module state. The result
 * is that a write succeeds (the API genuinely saved it) but the page
 * that reads it back never sees it.
 *
 * Silently losing a write is far worse than saying so up front, which
 * is all this banner does. It disappears the moment Supabase env vars
 * are set, and never renders in local dev (which persists to
 * .data/store.json and works normally).
 */
export function StoreModeBanner() {
  if (storeMode() !== "memory") return null;

  return (
    <div
      role="status"
      className="mb-6 flex flex-wrap items-start gap-3 rounded-3xl border border-gold-500/50 bg-gold-500/10 p-4 print:hidden"
    >
      <IconShield className="mt-0.5 h-5 w-5 shrink-0 text-cocoa-700" />
      <div className="min-w-0 flex-1">
        <p className="font-display text-base text-ink-900">
          Demo mode — changes you make here won&rsquo;t stick.
        </p>
        <p className="mt-1 text-xs leading-relaxed text-cocoa-700">
          This deployment has no database connected, so the data lives in
          memory. Invoices, notes, and uploaded contracts will save
          successfully and then disappear on the next page load. Everything
          you can <em>read</em> is accurate — only writes are affected.
          Connect Supabase (three environment variables) to make them
          permanent, or run the app locally where writes persist to disk.
        </p>
      </div>
    </div>
  );
}
