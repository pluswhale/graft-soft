import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type OverlayLabelProps = {
  children: ReactNode;
  className?: string;
};

/**
 * Large angled gradient label for numbered sections (01–08). Replaces the
 * small eyebrow and overlaps the section heading beneath it (step 11).
 *
 * Values approved in the OverlayTuner session: opaque gradient fill
 * (blue → mint), 24px mono uppercase, shifted left, dipped slightly down,
 * rotated -10°, overlap depth -0.6em (scales with the font size).
 */
export function OverlayLabel({ children, className }: OverlayLabelProps) {
  return (
    <p
      style={{
        fontSize: "1.5rem",
        marginLeft: "-1.1875rem",
        // Overlap depth scales with the font size so it holds on every viewport.
        marginBottom: "-0.6em",
        // Visual-only shifts: the heading itself stays in place.
        translate: "0 0.4375rem",
        rotate: "-10deg",
      }}
      className={cn(
        "relative z-10 w-fit select-none font-mono font-semibold uppercase leading-[1.05] tracking-[-0.02em]",
        "bg-[linear-gradient(100deg,var(--color-primary)_0%,var(--color-mint)_100%)] bg-clip-text text-transparent",
        className,
      )}
    >
      {children}
    </p>
  );
}
