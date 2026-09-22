"use client";

import { usePathname } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { ClaireaWidget } from "@/components/clairea/ClaireaWidget";

/**
 * Hides the public Header + Footer + Clairéa widget on /admin routes.
 * The admin console runs as its own self-contained chrome (sidebar +
 * content-authoring top nav), so the public site nav would just be
 * noise there.
 */
function isAdmin(pathname: string | null) {
  return !!pathname?.startsWith("/admin");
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

/** Signing in and signing up are one task each; a chat bubble in the
 *  corner is only a distraction there. Clairéa is for browsing. */
function isAuthScreen(pathname: string | null) {
  return pathname === "/login" || pathname === "/register";
}

export function ConditionalClairea() {
  const pathname = usePathname();
  if (isAdmin(pathname) || isAuthScreen(pathname)) return null;
  return <ClaireaWidget />;
}

/** Adds the top padding only on public routes (the admin shell handles its own layout). */
export function ConditionalMain({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const admin = isAdmin(pathname);
  return (
    <main
      id="main"
      className={admin ? "relative isolate" : "relative isolate pt-20 md:pt-24"}
    >
      {children}
    </main>
  );
}
