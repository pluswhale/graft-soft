/**
 * Hand-drawn "marker" underline for the angled overlay labels (step 11).
 *
 * Every label owns a stable seed derived from its id, so each stroke has its
 * own unique wave, drift, roughness and tilt (requirement 3). The same pure
 * code runs on the server and the client, which keeps SSR hydration exact.
 *
 * The tuning panel (`MarkerTuner`) persists per-label overrides in
 * localStorage and pokes `MARKER_EVENT`; `MarkerLine` picks the changes up.
 */

export type MarkerTune = {
  enabled: boolean;
  color: string;
  /** Stroke width in screen pixels (non-scaling stroke). */
  thickness: number;
  opacity: number;
  /** Vertical shift in em; larger values ride the line up onto the letters. */
  offsetY: number;
  /** Stroke length relative to the label width, %. */
  lengthPct: number;
  /** Wave height in viewBox units. */
  amplitude: number;
  /** Full wave periods across the line. */
  cycles: number;
  /** Low-frequency wobble plus micro jitter of a live marker stroke. */
  roughness: number;
  /** Max random rotation of the whole stroke, degrees. */
  tilt: number;
  /** 0 means "derive a stable unique seed from the label id". */
  seed: number;
};

export const DEFAULT_MARKER_TUNE: MarkerTune = {
  enabled: true,
  color: "#e8323c",
  thickness: 3,
  opacity: 0.9,
  offsetY: 0.06,
  lengthPct: 105,
  amplitude: 6.5,
  cycles: 1.6,
  roughness: 2.5,
  tilt: 2,
  seed: 0,
};

/**
 * Tuned values frozen from the MarkerTuner session (per-label overrides the
 * owner approved). They ship as defaults for every visitor; the panel can
 * still override them on top via localStorage.
 */
export const BAKED_MARKER_TUNES: Record<string, Partial<MarkerTune>> = {
  studio: {
    enabled: true,
    color: "#315efb",
    thickness: 3,
    opacity: 0.7,
    offsetY: 0.02,
    lengthPct: 108,
    amplitude: 10.5,
    cycles: 1.6,
    roughness: 3.25,
    tilt: 4.5,
  },
  services: {
    enabled: true,
    color: "#315efb",
    thickness: 4.5,
    opacity: 0.7,
    offsetY: 0,
    lengthPct: 98,
    amplitude: 6.5,
    cycles: 1.8,
    roughness: 1.25,
    tilt: 6,
  },
  process: {
    enabled: true,
    color: "#315efb",
    thickness: 2.5,
    opacity: 1,
    offsetY: -0.05,
    lengthPct: 110,
    amplitude: 8.5,
    cycles: 1.6,
    roughness: 7,
    tilt: 0.25,
  },
  stages: {
    enabled: true,
    color: "#315efb",
    thickness: 3.5,
    opacity: 0.9,
    offsetY: -0.02,
    lengthPct: 105,
    amplitude: 10.5,
    cycles: 2.4,
    roughness: 2.5,
    tilt: 0,
  },
  cases: {
    enabled: true,
    color: "#315efb",
    thickness: 4.5,
    opacity: 0.75,
    offsetY: -0.12,
    lengthPct: 92,
    amplitude: 14,
    cycles: 2.5,
    roughness: 0,
    tilt: 1,
  },
  engagement: {
    enabled: true,
    color: "#315efb",
    thickness: 3,
    opacity: 0.55,
    offsetY: -0.03,
    lengthPct: 105,
    amplitude: 6.5,
    cycles: 1.8,
    roughness: 2.75,
    tilt: 6,
  },
  pricing: {
    enabled: true,
    color: "#315efb",
    thickness: 3,
    opacity: 0.75,
    offsetY: 0.02,
    lengthPct: 105,
    amplitude: 9.5,
    cycles: 2.2,
    roughness: 2.5,
    tilt: 0,
  },
  contact: {
    enabled: true,
    color: "#315efb",
    thickness: 6,
    opacity: 0.9,
    offsetY: -0.03,
    lengthPct: 90,
    amplitude: 13,
    cycles: 1.4,
    roughness: 2.5,
    tilt: 1,
  },
};

export const MARKER_STORAGE_KEY = "marker-tune-v1";
export const MARKER_EVENT = "marker-tune-change";

export type MarkerTuneMap = Record<string, Partial<MarkerTune>>;

/** FNV-1a — stable string hash used as the default per-label seed. */
export function hashSeed(id: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Deterministic PRNG so server and client draw the identical stroke. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

const VIEW_W = 200;
const BASE_Y = 26;
const POINTS = 72;

/** Quadratic smoothing through segment midpoints — no polygonal corners. */
function toSmoothPath(points: Array<[number, number]>): string {
  if (points.length < 3) return "";
  let d = `M${points[0][0].toFixed(2)} ${points[0][1].toFixed(2)}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    d += `Q${x0.toFixed(2)} ${y0.toFixed(2)} ${((x0 + x1) / 2).toFixed(2)} ${((y0 + y1) / 2).toFixed(2)}`;
  }
  const [lx, ly] = points[points.length - 1];
  return `${d}L${lx.toFixed(2)} ${ly.toFixed(2)}`;
}

export type MarkerShape = { d: string; d2: string; rotate: number };

/**
 * Builds the marker stroke for a tune + seed inside a `0 0 ${VIEW_W} ${VIEW_H}`
 * viewBox: one main pass and a shorter offset re-trace that imitates a marker
 * going over the same line twice.
 */
export function buildMarkerPath(tune: MarkerTune): MarkerShape {
  const rnd = mulberry32(tune.seed >>> 0);
  const phase = rnd() * Math.PI * 2;
  const cycles = tune.cycles * (0.85 + rnd() * 0.3);
  const amp = tune.amplitude * (0.8 + rnd() * 0.4);
  const drift = (rnd() * 2 - 1) * 3;
  const rotate = (rnd() * 2 - 1) * tune.tilt;

  // Low-frequency wobble knots, linearly interpolated across the line.
  const KNOTS = 9;
  const knots: number[] = [];
  for (let k = 0; k <= KNOTS; k++) knots.push((rnd() * 2 - 1) * tune.roughness);

  const points: Array<[number, number]> = [];
  for (let i = 0; i <= POINTS; i++) {
    const t = i / POINTS;
    // Taper the wave towards the ends so the stroke starts and lands calmly.
    const envelope = Math.sin(Math.PI * clamp01((t - 0.02) / 0.96));
    const kPos = t * KNOTS;
    const ki = Math.min(KNOTS - 1, Math.floor(kPos));
    const kf = kPos - ki;
    const wobble = knots[ki] * (1 - kf) + knots[ki + 1] * kf;
    const micro = (rnd() * 2 - 1) * tune.roughness * 0.3;
    const wave =
      Math.sin(phase + t * Math.PI * 2 * cycles) +
      0.45 * Math.sin(phase * 1.7 + t * Math.PI * 2 * cycles * 2.3 + 1.2);
    const y = BASE_Y + drift * (t - 0.5) + amp * envelope * wave + (wobble + micro) * envelope;
    points.push([t * VIEW_W, y]);
  }

  // Secondary re-trace: a shorter pass, shifted down like a real double stroke.
  const from = Math.floor((0.1 + rnd() * 0.15) * POINTS);
  const to = Math.floor((0.68 + rnd() * 0.24) * POINTS);
  const off = 0.8 + rnd() * 1.8;
  const retraced = points
    .slice(from, to + 1)
    .map(([x, y]) => [x + 0.6, y + off] as [number, number]);

  return { d: toSmoothPath(points), d2: toSmoothPath(retraced), rotate };
}

/** Merges defaults + baked session values + stored overrides; resolves the seed. */
export function resolveTune(id: string, override?: Partial<MarkerTune> | null): MarkerTune {
  return {
    ...DEFAULT_MARKER_TUNE,
    ...BAKED_MARKER_TUNES[id],
    ...(override ?? {}),
    seed: override?.seed || hashSeed(id),
  };
}

export function randomSeed(): number {
  return Math.floor(Math.random() * 1e9) + 1;
}

export function loadMarkerTunes(): MarkerTuneMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(MARKER_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as MarkerTuneMap) : {};
  } catch {
    return {};
  }
}

export function saveMarkerTunes(map: MarkerTuneMap): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(MARKER_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Private mode / quota — the panel still works for this session.
  }
  window.dispatchEvent(new CustomEvent(MARKER_EVENT));
}
