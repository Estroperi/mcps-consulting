"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Browser-side Supabase client. Returns null when the project hasn't been
 * configured yet — callers should treat that as "unauthenticated, demo mode".
 *
 * Singleton per page load (Supabase docs recommend not creating fresh clients
 * inside React render).
 */
let _client: SupabaseClient | null | undefined;

export function getBrowserSupabase(): SupabaseClient | null {
  if (_client !== undefined) return _client;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) {
    _client = null;
    return null;
  }
  _client = createBrowserClient(url, anon);
  return _client;
}

export function isSupabaseAvailable(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}
