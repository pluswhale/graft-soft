"use client";

import { useMemo } from "react";
import {
  buildMarkerPath,
  resolveTune,
  type MarkerTune,
} from "@/lib/markerTune";

const SILVER: [string, string][] = [
  ["0", "#8b91a2"],
  ["0.16", "#e9ecf2"],
  ["0.32", "#9aa1b2"],
  ["0.48", "#fdfdff"],
  ["0.64", "#a9a4c0"],
  ["0.8", "#eef1f6"],
  ["1", "#8b91a2"],
];

/**
 * Silver hand-drawn marker stroke behind an angled overlay label (step 11).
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

  const metal = `marker-metal-${id}`;
  const thickness = Math.max(tune.thickness, 3.5);
  const stroke = {
    fill: "none",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    vectorEffect: "non-scaling-stroke",
  } as const;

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
      <defs>
        <linearGradient id={metal} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="200" y2="0">
          {SILVER.map(([offset, color]) => (
            <stop key={offset} offset={offset} stopColor={color} />
          ))}
        </linearGradient>
      </defs>
      <path d={shape.d} {...stroke} stroke="#6f7589" strokeWidth={thickness + 1.25} opacity={0.55} transform="translate(0 1.6)" />
      <path d={shape.d} {...stroke} stroke={`url(#${metal})`} strokeWidth={thickness} />
    </svg>
  );
}
