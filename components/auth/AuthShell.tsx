import Link from "next/link";
import { IconLogomark } from "@/components/icons/Icon";

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer: React.ReactNode;
}

/** Shared auth layout — the page-level component just owns the form state. */
export function AuthShell({ title, subtitle, children, footer }: AuthShellProps) {
  return (
    <section className="relative isolate min-h-[calc(100vh-5rem)] overflow-hidden grain-overlay">
      <div
        aria-hidden
        className="pointer-events-none absolute -left-32 top-10 h-[28rem] w-[28rem] rounded-full bg-maroon-700/15 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-32 top-32 h-80 w-80 rounded-full bg-gold-400/15 blur-3xl"
      />

      <div className="container-x flex min-h-[calc(100vh-5rem)] items-center justify-center py-16">
        <div className="w-full max-w-md">
          <Link href="/" className="mb-8 inline-flex items-center gap-2.5">
            <IconLogomark className="h-9 w-9" />
            <span className="font-display text-lg font-semibold tracking-tight text-ink-900">
              MCPS
            </span>
          </Link>

          <div className="card overflow-hidden p-8">
            <h1 className="font-display text-3xl text-ink-900">{title}</h1>
            <p className="mt-2 text-ink-400">{subtitle}</p>

            <div className="mt-8 space-y-5">{children}</div>
          </div>

          <p className="mt-6 text-center text-sm text-ink-400">{footer}</p>
        </div>
      </div>
    </section>
  );
}
