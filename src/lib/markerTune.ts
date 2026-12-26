/**
 * Hand-drawn "marker" underline for the angled overlay labels (step 11).
 *
 * Every label owns a stable seed derived from its id, so each stroke has its
 * own unique wave, drift, roughness and tilt (requirement 3). The same pure
 * code runs on the server and the client, which keeps SSR hydration exact.
 */

export type MarkerTune = {
  enabled: boolean;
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
  offsetY: 0.06,
  lengthPct: 105,
  amplitude: 6.5,
  cycles: 1.6,
  roughness: 2.5,
  tilt: 2,
  seed: 0,
};

/**
 * Tuned values frozen from a tuning session (per-label overrides the
 * owner approved). They ship as defaults for every visitor.
 */
export const BAKED_MARKER_TUNES: Record<string, Partial<MarkerTune>> = {
  hero: {
    offsetY: 0.0,
    lengthPct: 106,
    amplitude: 3.5,
    cycles: 0.9,
    roughness: 1.5,
    tilt: 0.6,
  },
  studio: {
    enabled: true,
    offsetY: 0.02,
    lengthPct: 108,
    amplitude: 10.5,
    cycles: 1.6,
    roughness: 3.25,
    tilt: 4.5,
  },
  services: {
    enabled: true,
    offsetY: 0,
    lengthPct: 98,
    amplitude: 6.5,
    cycles: 1.8,
    roughness: 1.25,
    tilt: 6,
  },
  process: {
    enabled: true,
    offsetY: -0.05,
    lengthPct: 110,
    amplitude: 8.5,
    cycles: 1.6,
    roughness: 7,
    tilt: 0.25,
  },
  stages: {
    enabled: true,
    offsetY: -0.02,
    lengthPct: 105,
    amplitude: 10.5,
    cycles: 2.4,
    roughness: 2.5,
    tilt: 0,
  },
  cases: {
    enabled: true,
    offsetY: -0.12,
    lengthPct: 92,
    amplitude: 14,
    cycles: 2.5,
    roughness: 0,
    tilt: 1,
  },
  pricing: {
    enabled: true,
    offsetY: -0.03,
    lengthPct: 105,
    amplitude: 6.5,
    cycles: 1.8,
    roughness: 2.75,
    tilt: 6,
  },
  team: {
    enabled: true,
    offsetY: -0.03,
    lengthPct: 105,
    amplitude: 6.5,
    cycles: 2.2,
    roughness: 2.75,
    tilt: 6,
  },
  contact: {
    enabled: true,
    offsetY: -0.03,
    lengthPct: 90,
    amplitude: 13,
    cycles: 1.4,
    roughness: 2.5,
    tilt: 1,
  },
  faq: {
    enabled: true,
    offsetY: 0.02,
    lengthPct: 105,
    amplitude: 8.5,
    cycles: 1.8,
    roughness: 2.5,
    tilt: 1,
  },
};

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
const BRISTLES = 5;
const BRUSH_WIDTH = 9;

/** Closed ribbon with a soft outline: one group of brush bristles. */
function toRibbon(top: Array<[number, number]>, bottom: Array<[number, number]>): string {
  const outline = [...top, ...bottom.reverse()];
  const at = ([x, y]: [number, number]) => `${x.toFixed(1)} ${y.toFixed(1)}`;
  let d = `M${at(outline[0])}`;
  for (let i = 1; i < outline.length - 1; i++) {
    const [x0, y0] = outline[i];
    const [x1, y1] = outline[i + 1];
    d += `Q${at([x0, y0])} ${at([(x0 + x1) / 2, (y0 + y1) / 2])}`;
  }
  return `${d}Z`;
}

export type MarkerShape = { bristles: string[]; rotate: number };

/**
 * Builds a paint-brush stroke for a tune + seed inside a `0 0 200 40` viewBox.
 * Bristle groups overlap in the middle and split towards the ends, which
 * leaves the dry gaps of a real brush.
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

  const bristles = Array.from({ length: BRISTLES }, (_, strand) => {
    const lane = (strand / (BRISTLES - 1) - 0.5) * BRUSH_WIDTH;
    const edge = Math.abs(strand / (BRISTLES - 1) - 0.5) * 2;
    const from = Math.floor(rnd() * (0.02 + edge * 0.05) * POINTS);
    const to = Math.ceil((1 - rnd() * (0.05 + edge * 0.16)) * POINTS);
    const top: Array<[number, number]> = [];
    const bottom: Array<[number, number]> = [];
    for (let i = from; i <= to; i += 3) {
      const [x, y] = points[Math.min(i, POINTS)];
      const t = i / POINTS;
      const load = clamp01((i - from) / 5 + 0.35) * (1 - 0.72 * clamp01((t - 0.55) / 0.45));
      const spread = 1 - 0.18 * clamp01((t - 0.5) / 0.5);
      const half = (BRUSH_WIDTH / BRISTLES) * 0.95 * load * (0.8 + rnd() * 0.4);
      const center = y + lane * spread + (rnd() * 2 - 1) * 0.35;
      top.push([x, center - half]);
      bottom.push([x, center + half]);
    }
    return toRibbon(top, bottom);
  });

  return { bristles, rotate };
}

/** Merges defaults + baked session values; resolves the seed. */
export function resolveTune(id: string): MarkerTune {
  return {
    ...DEFAULT_MARKER_TUNE,
    ...BAKED_MARKER_TUNES[id],
    seed: hashSeed(id),
  };
}
