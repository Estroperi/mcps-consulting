import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { ClaireaWidget } from "@/components/clairea/ClaireaWidget";
import { ScrollProgress } from "@/components/ui/ScrollProgress";
import { NavProgress } from "@/components/ui/NavProgress";
import { CursorHalo } from "@/components/ui/CursorHalo";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: `${site.name} — ${site.tagline}`,
    template: `%s · ${site.name}`,
  },
  description: site.description,
  applicationName: site.name,
  authors: [{ name: site.founder }],
  keywords: [
    "HR consulting Philippines",
    "Organizational Development",
    "Coach Tina Sioson",
    "MCPS Consulting",
    "executive coaching",
    "training & facilitation",
  ],
  openGraph: {
    title: site.name,
    description: site.description,
    url: site.url,
    siteName: site.name,
    locale: "en_PH",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: site.name,
    description: site.description,
  },
  icons: {
    icon: "/favicon.svg",
  },
};

export const viewport: Viewport = {
  themeColor: "#7c1d2e",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen overflow-x-clip">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-maroon-800 focus:px-4 focus:py-2 focus:text-cream-50"
        >
          Skip to content
        </a>
        <ScrollProgress />
        <NavProgress />
        <CursorHalo />
        <Header />
        <main id="main" className="relative isolate pt-20 md:pt-24">
          {children}
        </main>
        <Footer />
        <ClaireaWidget />
      </body>
    </html>
  );
}
