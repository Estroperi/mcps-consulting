"use client";

import { AuthForm } from "@/components/auth/AuthForm";

interface Props {
  redirectTo?: string;
}

/**
 * Login screen — the test-account picker has been removed from the
 * public UI so screenshots stay clean. Seed accounts still exist in
 * the store; admins log in with their actual email + password.
 */
export function LoginScreen({ redirectTo }: Props) {
  return <AuthForm mode="signin" redirectTo={redirectTo} />;
}
