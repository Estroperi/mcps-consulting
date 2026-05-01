import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/AuthShell";
import { AuthForm } from "@/components/auth/AuthForm";

export const metadata: Metadata = {
  title: "Sign in",
};

export default function LoginPage({
  searchParams,
}: {
  searchParams?: { next?: string };
}) {
  const next = searchParams?.next ?? "/dashboard";
  return (
    <AuthShell
      title="Welcome back."
      subtitle="Sign in to access your bookings, enrolled courses, and saved articles."
      footer={
        <>
          New here?{" "}
          <Link className="font-medium text-maroon-800 underline-grow" href="/register">
            Create an account
          </Link>
        </>
      }
    >
      <AuthForm mode="signin" redirectTo={next} />
    </AuthShell>
  );
}
