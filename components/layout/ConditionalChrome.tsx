"use client";

import { usePathname } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { ClaireaWidget } from "@/components/clairea/ClaireaWidget";
import { TermsGate } from "@/components/account/TermsGate";

/**
 * Hides the public Header + Footer + Clairéa widget in the two
 * back-office consoles, /admin and /finance. Each brings its own header
 * (ConsoleHeader), so the public site nav would just be noise there.
 */
function isAdmin(pathname: string | null) {
  return !!pathname && (pathname.startsWith("/admin") || pathname.startsWith("/finance"));
}

export function ConditionalHeader() {
  const pathname = usePathname();
  if (isAdmin(pathname)) return null;
  return <Header />;
}

export function ConditionalFooter() {
  const pathname = usePathname();
  if (isAdmin(pathname)) return null;
  return <Footer />;
}

/** Signing in, signing up and resetting a password are one task each;
 *  a chat bubble in the corner is only a distraction there. Clairéa is
 *  for browsing. */
const AUTH_SCREENS = new Set(["/login", "/register", "/forgot-password", "/reset-password"]);
function isAuthScreen(pathname: string | null) {
  return !!pathname && AUTH_SCREENS.has(pathname);
}

export function ConditionalClairea() {
  const pathname = usePathname();
  if (isAdmin(pathname) || isAuthScreen(pathname)) return null;
  return <ClaireaWidget />;
}

/** The terms a customer accepts at each log-in — not in the consoles. */
export function ConditionalTermsGate() {
  const pathname = usePathname();
  if (isAdmin(pathname)) return null;
  return <TermsGate />;
}

/** Adds the top padding only on public routes (the admin shell handles its own layout). */
export function ConditionalMain({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const admin = isAdmin(pathname);
  return (
    <main
      id="main"
      data-site={admin ? "console" : "public"}
      className={admin ? "relative isolate" : "relative isolate pt-16 md:pt-20"}
    >
      {children}
    </main>
  );
}
