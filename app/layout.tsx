import type { Metadata, Viewport } from "next";
import {
  Fraunces,
  Plus_Jakarta_Sans,
  Caveat,
  JetBrains_Mono,
} from "next/font/google";
import "./globals.css";
import {
  ConditionalHeader,
  ConditionalFooter,
  ConditionalClairea,
  ConditionalMain,
  ConditionalTermsGate,
} from "@/components/layout/ConditionalChrome";
import { ScrollProgress } from "@/components/ui/ScrollProgress";
import { NavProgress } from "@/components/ui/NavProgress";
import { site } from "@/lib/site";

/* Self-hosted via next/font — no render-blocking Google CSS request,
   zero layout shift (size-adjusted fallbacks), fonts cached with the app. */
const fraunces = Fraunces({
  subsets: ["latin"],
  style: ["normal", "italic"],
  axes: ["SOFT", "opsz"],
  display: "swap",
  variable: "--font-fraunces",
});
const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-jakarta",
});
const caveat = Caveat({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-caveat",
});
const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
  variable: "--font-jetbrains",
});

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
    icon: [
      { url: "/mcps-logo.png", type: "image/png" },
      { url: "/favicon.svg", type: "image/svg+xml" },
    ],
    apple: "/mcps-logo.png",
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
    <html
      lang="en"
      className={`${fraunces.variable} ${jakarta.variable} ${caveat.variable} ${jetbrains.variable}`}
    >
      <body className="min-h-screen overflow-x-clip">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-maroon-800 focus:px-4 focus:py-2 focus:text-cream-50"
        >
          Skip to content
        </a>
        <ScrollProgress />
        <NavProgress />
        <ConditionalHeader />
        <ConditionalMain>{children}</ConditionalMain>
        <ConditionalFooter />
        <ConditionalClairea />
        <ConditionalTermsGate />
      </body>
    </html>
  );
}
