import { cn } from "@/lib/utils";

interface AuroraProps {
  variant?: "light" | "deep" | "honey";
  className?: string;
}

/**
 * Soft multi-tone aurora background.
 *
 * Perf note: this used to be three ~48rem circles with `blur-3xl`
 * drifting on infinite framer-motion loops — the browser had to keep
 * three enormous blurred textures alive and recomposite them every
 * frame on every page. Radial gradients already look blurred, so we
 * now paint the same wash as one static layered-gradient div: identical
 * mood, zero per-frame cost, no client JS.
 */
export function Aurora({ variant = "light", className }: AuroraProps) {
  const background =
    variant === "deep"
      ? `radial-gradient(52rem 44rem at -8% -8%, rgba(226, 181, 106, 0.38), transparent 62%),
         radial-gradient(48rem 40rem at 104% 6%, rgba(168, 39, 66, 0.42), transparent 62%),
         radial-gradient(44rem 38rem at 30% 108%, rgba(124, 29, 46, 0.45), transparent 64%)`
      : variant === "honey"
      ? `radial-gradient(52rem 44rem at -8% -8%, rgba(198, 147, 55, 0.32), transparent 62%),
         radial-gradient(48rem 40rem at 104% 6%, rgba(226, 181, 106, 0.32), transparent 62%),
         radial-gradient(44rem 38rem at 30% 108%, rgba(168, 39, 66, 0.16), transparent 64%)`
      : `radial-gradient(52rem 44rem at -8% -8%, rgba(198, 147, 55, 0.34), transparent 62%),
         radial-gradient(48rem 40rem at 104% 6%, rgba(168, 39, 66, 0.26), transparent 62%),
         radial-gradient(44rem 38rem at 30% 108%, rgba(226, 181, 106, 0.36), transparent 64%)`;

  return (
    <div
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-0 -z-10 overflow-hidden",
        className,
      )}
      style={{ background }}
    />
  );
}
