import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { MarkerLine } from "./MarkerLine";

type OverlayLabelProps = {
  children: ReactNode;
  className?: string;
  /**
   * Stable id of the label ("studio", "services", …). Drives the unique
   * marker-underline shape and links the label to the MarkerTuner panel.
   */
  id?: string;
};

/**
 * Large angled gradient label for numbered sections (01–08). Replaces the
 * small eyebrow and overlaps the section heading beneath it (step 11).
 *
 * Values approved in the OverlayTuner session: opaque gradient fill
 * (blue → mint), 24px mono uppercase, shifted left, dipped slightly down,
 * rotated -10°, overlap depth -0.6em (scales with the font size).
 *
 * Step 11 addition: a hand-drawn red marker stroke sits on the background
 * layer behind the letters and rides up onto their bottom edge. Every label
 * gets its own unique stroke (seeded from `id`); tune it via MarkerTuner.
 */
export function OverlayLabel({ children, className, id = "overlay" }: OverlayLabelProps) {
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
        className,
      )}
    >
      <MarkerLine id={id} />
      {/* The gradient lives on the inner span so the marker line stays behind the glyphs. */}
      <span className="relative z-[1] bg-[linear-gradient(100deg,var(--color-primary)_0%,var(--color-mint)_100%)] bg-clip-text text-transparent">
        {children}
      </span>
    </p>
  );
}
