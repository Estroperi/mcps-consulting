import { cn } from "@/lib/utils";

interface SectionDividerProps {
  /** Optional caption that floats in the middle of the divider. */
  label?: string;
  /** Surface tone — light divider sits on cream, dark sits on cocoa. */
  tone?: "light" | "dark";
  className?: string;
}

/**
 * Decorative band placed between major sections to give the page a
 * deliberate rhythm at wide viewports. Tiny — adds breath, not height.
 */
export function SectionDivider({
  label,
  tone = "light",
  className,
}: SectionDividerProps) {
  const labelTone =
    tone === "dark" ? "text-gold-400/80" : "text-maroon-800/70";

  return (
    <div
      aria-hidden
      className={cn(
        "divider-band flex items-center justify-center",
        className,
      )}
    >
      {label ? (
        <span
          className={cn(
            "relative z-10 inline-flex items-center gap-3 px-5 font-mono text-[0.62rem] font-semibold uppercase tracking-[0.45em]",
            labelTone,
          )}
        >
          <span className="glyph-diamond" />
          {label}
          <span className="glyph-diamond" />
        </span>
      ) : null}
    </div>
  );
}
