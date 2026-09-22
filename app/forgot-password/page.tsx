import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/AuthShell";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage({
  searchParams,
}: {
  searchParams?: { email?: string };
}) {
  return (
    <AuthShell
      title="Forgot your password?"
      subtitle="Enter the email you sign in with and we'll send you a link to set a new one."
      footer={
        <>
          Remembered it?{" "}
          <Link className="font-medium text-maroon-800 underline-grow" href="/login">
            Back to sign in
          </Link>
        </>
      }
    >
      <ForgotPasswordForm initialEmail={searchParams?.email ?? ""} />
    </AuthShell>
  );
}
