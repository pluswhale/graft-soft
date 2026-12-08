import { derive } from "./derive";
import { CELL, type Grid } from "./grid";
import type { Plan, Point } from "./types";

export interface PlanDiff {
  rooms: { id: string; name: string; before: number | null; after: number | null }[];
  addedWalls: string[];
  removedWalls: string[];
  movedWalls: string[];
  addedOpenings: string[];
  removedOpenings: string[];
  addedFurniture: string[];
  removedFurniture: string[];
  movedFurniture: string[];
}

export function diffPlans(before: Plan, after: Plan): PlanDiff {
  const a = derive(before);
  const b = derive(after);
  const ids = [...new Set([...a.rooms.map((r) => r.id), ...b.rooms.map((r) => r.id)])];
  const rooms = ids
    .map((id) => {
      const x = a.rooms.find((r) => r.id === id);
      const y = b.rooms.find((r) => r.id === id);
      return { id, name: y?.name ?? x?.name ?? id, before: x?.area ?? null, after: y?.area ?? null };
    })
    .filter((r) => r.before !== r.after || a.rooms.find((x) => x.id === r.id)?.name !== b.rooms.find((x) => x.id === r.id)?.name);
  const wa = new Map(a.walls.map((w) => [w.id, w]));
  const wb = new Map(b.walls.map((w) => [w.id, w]));
  const oa = new Set(before.openings.map((o) => o.id));
  const ob = new Set(after.openings.map((o) => o.id));
  const fa = new Map(before.furniture.map((f) => [f.id, f]));
  const fb = new Map(after.furniture.map((f) => [f.id, f]));
  return {
    rooms,
    addedWalls: [...wb.keys()].filter((id) => !wa.has(id)),
    removedWalls: [...wa.keys()].filter((id) => !wb.has(id)),
    movedWalls: [...wb.keys()].filter((id) => {
      const p = wa.get(id);
      const q = wb.get(id)!;
      return p && (p.line !== q.line || p.start !== q.start || p.end !== q.end);
    }),
    addedOpenings: [...ob].filter((id) => !oa.has(id)),
    removedOpenings: [...oa].filter((id) => !ob.has(id)),
    addedFurniture: [...fb.keys()].filter((id) => !fa.has(id)),
    removedFurniture: [...fa.keys()].filter((id) => !fb.has(id)),
    movedFurniture: [...fb.keys()].filter((id) => {
      const p = fa.get(id);
      const q = fb.get(id)!;
      return p && (p.x !== q.x || p.y !== q.y || p.rotation !== q.rotation);
    }),
  };
}

export const isEmptyDiff = (d: PlanDiff) =>
  !d.rooms.length &&
  !d.addedWalls.length &&
  !d.removedWalls.length &&
  !d.movedWalls.length &&
  !d.addedOpenings.length &&
  !d.removedOpenings.length &&
  !d.addedFurniture.length &&
  !d.removedFurniture.length &&
  !d.movedFurniture.length;

export function labelPoints(g: Grid): Map<string, Point> {
  const dist = new Int32Array(g.owner.length).fill(0);
  const queue: number[] = [];
  for (let k = 0; k < g.owner.length; k++) {
    const i = k % g.w;
    const j = (k - i) / g.w;
    const o = g.owner[k];
    if (o < 0) continue;
    const edge =
      i === 0 || j === 0 || i === g.w - 1 || j === g.h - 1 || g.owner[k - 1] !== o || g.owner[k + 1] !== o || g.owner[k - g.w] !== o || g.owner[k + g.w] !== o;
    if (edge) {
      dist[k] = 1;
      queue.push(k);
    }
  }
  for (let q = 0; q < queue.length; q++) {
    const k = queue[q];
    const i = k % g.w;
    for (const n of [i > 0 ? k - 1 : -1, i < g.w - 1 ? k + 1 : -1, k - g.w, k + g.w]) {
      if (n < 0 || n >= g.owner.length || g.owner[n] !== g.owner[k] || dist[n]) continue;
      dist[n] = dist[k] + 1;
      queue.push(n);
    }
  }
  const maxD = new Map<number, number>();
  for (let k = 0; k < g.owner.length; k++) if (g.owner[k] >= 0) maxD.set(g.owner[k], Math.max(maxD.get(g.owner[k]) ?? 0, dist[k]));
  const peaks = new Map<number, number[]>();
  for (let k = 0; k < g.owner.length; k++) {
    const o = g.owner[k];
    if (o >= 0 && dist[k] === maxD.get(o)) peaks.set(o, [...(peaks.get(o) ?? []), k]);
  }
  const out = new Map<string, Point>();
  for (const [o, ks] of peaks) {
    const pts = ks.map((k) => [k % g.w, Math.floor(k / g.w)] as Point);
    const mx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
    const my = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    const [i, j] = pts.reduce((b, p) => (Math.hypot(p[0] - mx, p[1] - my) < Math.hypot(b[0] - mx, b[1] - my) ? p : b));
    const near = Math.hypot(i - mx, j - my) <= 1;
    out.set(g.ids[o], [((near ? mx : i) + 0.5) * CELL, ((near ? my : j) + 0.5) * CELL]);
  }
  return out;
}
