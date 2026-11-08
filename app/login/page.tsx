import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { LoginScreen } from "@/components/auth/LoginScreen";
import { safeNext } from "@/lib/safe-next";

export const metadata: Metadata = {
  title: "Log In",
};

/** Titled "Log In", with nothing under it (client, 9 November 2026). */
export default function LoginPage({
  searchParams,
}: {
  searchParams?: { next?: string };
}) {
  const next = safeNext(searchParams?.next);
  return (
    <AuthShell title="Log In">
      <LoginScreen redirectTo={next} />
    </AuthShell>
  );
}
