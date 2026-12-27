"use client";

import { useMemo } from "react";
import { cn } from "@/lib/cn";
import { buildMarkerPath, resolveTune } from "@/lib/markerTune";

/**
 * Hand-painted brush stroke behind a label or a heading word.
 *
 * It sits on the background layer and rides up onto the bottom of the letters.
 * The shape is unique per id; parameters live in `BAKED_MARKER_TUNES`.
 */
export function MarkerLine({ id, className }: { id: string; className?: string }) {
  const tune = useMemo(() => resolveTune(id), [id]);
  const shape = useMemo(() => buildMarkerPath(tune), [tune]);

  if (!tune.enabled) return null;

  return (
    <svg
      aria-hidden
      viewBox="0 0 200 40"
      preserveAspectRatio="none"
      className={cn("pointer-events-none absolute z-0 overflow-visible fill-[#ee7fae]", className)}
      style={{
        left: `${(100 - tune.lengthPct) / 2}%`,
        width: `${tune.lengthPct}%`,
        height: "0.55em",
        bottom: `${tune.offsetY - 0.12}em`,
        rotate: `${shape.rotate}deg`,
      }}
    >
      {shape.bristles.map((d, index) => (
        <path key={index} d={d} opacity={index % 2 ? 0.85 : 1} />
      ))}
    </svg>
  );
}
