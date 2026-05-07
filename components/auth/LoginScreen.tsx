"use client";

import * as React from "react";
import { isSupabaseAvailable } from "@/lib/supabase/browser";
import { AuthForm } from "@/components/auth/AuthForm";
import { TestAccountsPanel, type TestAccount } from "@/components/auth/TestAccountsPanel";

interface Props {
  redirectTo?: string;
}

/**
 * Wraps the AuthForm and TestAccountsPanel together. The panel only
 * renders in demo mode (no Supabase); picking a test account drives
 * the form's prefill, so users can sign in with one click.
 */
export function LoginScreen({ redirectTo }: Props) {
  const [prefill, setPrefill] = React.useState<
    { email: string; password: string } | undefined
  >();

  function pick(a: TestAccount) {
    setPrefill({ email: a.email, password: a.password });
  }

  return (
    <div className="space-y-6">
      <AuthForm mode="signin" redirectTo={redirectTo} prefill={prefill} />
      {isSupabaseAvailable() ? null : <TestAccountsPanel onPick={pick} />}
    </div>
  );
}
