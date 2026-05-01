import * as React from "react";
import { cn } from "@/lib/utils";

interface MarqueeProps extends React.HTMLAttributes<HTMLDivElement> {
  pauseOnHover?: boolean;
  reverse?: boolean;
}

/** Infinite marquee — duplicates children once for seamless looping. */
export function Marquee({
  children,
  className,
  pauseOnHover = true,
  reverse = false,
  ...rest
}: MarqueeProps) {
  return (
    <div
      className={cn(
        "group flex w-full overflow-hidden mask-fade-r",
        className,
      )}
      {...rest}
    >
      <div
        className={cn(
          "flex shrink-0 animate-marquee items-center gap-12 pr-12",
          reverse && "[animation-direction:reverse]",
          pauseOnHover && "group-hover:[animation-play-state:paused]",
        )}
      >
        {children}
        {children}
      </div>
    </div>
  );
}
