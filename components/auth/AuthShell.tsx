interface AuthShellProps {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

/**
 * Shared auth layout — the page-level component just owns the form state.
 *
 * Just the card since the client's revision of 9 November 2026: no logo
 * and "Back to home" row above it (the site header is right there), no
 * sentence under the title, and no "New here? / Already have an
 * account?" line below — the header's Log in / Sign up button does that,
 * and hides itself on its own page.
 */
export function AuthShell({ title, subtitle, children, footer }: AuthShellProps) {
  return (
    <section className="relative isolate min-h-[calc(100svh-5rem)] overflow-hidden grain-overlay">
      <div
        aria-hidden
        className="pointer-events-none absolute -left-32 top-10 h-[28rem] w-[28rem] rounded-full bg-maroon-700/15 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-32 top-32 h-80 w-80 rounded-full bg-gold-400/15 blur-3xl"
      />

      <div className="container-x flex min-h-[calc(100svh-5rem)] items-center justify-center py-10">
        <div className="w-full max-w-md">
          <div className="card overflow-hidden p-8">
            <h1 className="font-display text-3xl text-ink-900">{title}</h1>
            {subtitle ? <p className="mt-2 text-ink-400">{subtitle}</p> : null}

            <div className="mt-6 space-y-5">{children}</div>
          </div>

          {footer ? <p className="mt-6 text-center text-sm text-ink-400">{footer}</p> : null}
        </div>
      </div>
    </section>
  );
}
