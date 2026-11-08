import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { AuthForm } from "@/components/auth/AuthForm";
import { safeNext } from "@/lib/safe-next";

export const metadata: Metadata = {
  title: "Register",
};

/** Titled "Register", with nothing under it (client, 9 November 2026). */
export default function RegisterPage({
  searchParams,
}: {
  searchParams?: { next?: string };
}) {
  return (
    <AuthShell title="Register">
      <AuthForm mode="signup" redirectTo={safeNext(searchParams?.next)} />
    </AuthShell>
  );
}
