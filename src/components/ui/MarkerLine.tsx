"use client";

import { useMemo } from "react";
import {
  buildMarkerPath,
  resolveTune,
  type MarkerTune,
} from "@/lib/markerTune";

/**
 * Red hand-drawn marker stroke behind an angled overlay label (step 11).
 *
 * It sits on the background layer (z-index below the text) and rides up onto
 * the bottom of the letters. The wave shape is unique per label id; parameters
 * are frozen in `BAKED_MARKER_TUNES` (see `lib/markerTune.ts`).
 */
export function MarkerLine({ id }: { id: string }) {
  const tune = resolveTune(id);
  const tuneKey = JSON.stringify(tune);
  const shape = useMemo(() => buildMarkerPath(JSON.parse(tuneKey) as MarkerTune), [tuneKey]);

  if (!tune.enabled) return null;

  return (
    <svg
      aria-hidden
      viewBox="0 0 200 40"
      preserveAspectRatio="none"
      className="pointer-events-none absolute z-0 overflow-visible"
      style={{
        left: `${(100 - tune.lengthPct) / 2}%`,
        width: `${tune.lengthPct}%`,
        height: "0.55em",
        bottom: `${tune.offsetY - 0.12}em`,
        rotate: `${shape.rotate}deg`,
      }}
    >
      <path
        d={shape.d}
        fill="none"
        stroke={tune.color}
        strokeWidth={tune.thickness}
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={tune.opacity}
        vectorEffect="non-scaling-stroke"
      />
      {/* Secondary re-trace — imitates the marker passing over the line again. */}
      <path
        d={shape.d2}
        fill="none"
        stroke={tune.color}
        strokeWidth={tune.thickness * 0.65}
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={tune.opacity * 0.35}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
