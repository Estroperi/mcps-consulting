import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/AuthShell";
import { AuthForm } from "@/components/auth/AuthForm";

export const metadata: Metadata = {
  title: "Create account",
};

export default function RegisterPage() {
  return (
    <AuthShell
      title="Make yourself at home."
      subtitle="An account lets you keep track of bookings, courses, and saved field notes."
      footer={
        <>
          Already have an account?{" "}
          <Link className="font-medium text-maroon-800 underline-grow" href="/login">
            Sign in
          </Link>
        </>
      }
    >
      <AuthForm mode="signup" />
    </AuthShell>
  );
}
