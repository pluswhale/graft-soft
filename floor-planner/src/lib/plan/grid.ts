import type { Plan, Point, Room, Segment } from "./types";

export const CELL = 10;

export interface Grid {
  w: number;
  h: number;
  owner: Int16Array;
  ids: string[];
}

export const snap = (v: number, step = CELL) => Math.round(v / step) * step;

function pointInPolygon(x: number, y: number, poly: Point[]) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function rasterize(plan: Plan): Grid {
  const w = plan.width / CELL;
  const h = plan.height / CELL;
  const owner = new Int16Array(w * h).fill(-1);
  plan.rooms.forEach((room, index) => {
    const xs = room.polygon.map((p) => p[0]);
    const ys = room.polygon.map((p) => p[1]);
    const i0 = Math.max(0, Math.floor(Math.min(...xs) / CELL));
    const i1 = Math.min(w, Math.ceil(Math.max(...xs) / CELL));
    const j0 = Math.max(0, Math.floor(Math.min(...ys) / CELL));
    const j1 = Math.min(h, Math.ceil(Math.max(...ys) / CELL));
    for (let j = j0; j < j1; j++) {
      for (let i = i0; i < i1; i++) {
        if (pointInPolygon((i + 0.5) * CELL, (j + 0.5) * CELL, room.polygon)) owner[j * w + i] = index;
      }
    }
  });
  return { w, h, owner, ids: plan.rooms.map((r) => r.id) };
}

export const ownerAt = (g: Grid, i: number, j: number) => (i < 0 || j < 0 || i >= g.w || j >= g.h ? -1 : g.owner[j * g.w + i]);

export function cellsOf(g: Grid, index: number): number[] {
  const out: number[] = [];
  for (let k = 0; k < g.owner.length; k++) if (g.owner[k] === index) out.push(k);
  return out;
}

export function components(g: Grid, index: number): number {
  const seen = new Uint8Array(g.owner.length);
  let count = 0;
  for (let k = 0; k < g.owner.length; k++) {
    if (g.owner[k] !== index || seen[k]) continue;
    count++;
    const stack = [k];
    seen[k] = 1;
    while (stack.length) {
      const c = stack.pop()!;
      const i = c % g.w;
      const j = (c - i) / g.w;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ni = i + di;
        const nj = j + dj;
        if (ownerAt(g, ni, nj) !== index) continue;
        const n = nj * g.w + ni;
        if (!seen[n]) {
          seen[n] = 1;
          stack.push(n);
        }
      }
    }
  }
  return count;
}

export function trace(g: Grid, index: number): Point[][] {
  const inside = (i: number, j: number) => ownerAt(g, i, j) === index;
  const edges = new Map<string, Point[]>();
  const add = (a: Point, b: Point) => {
    const key = `${a[0]},${a[1]}`;
    const list = edges.get(key) ?? [];
    list.push(b);
    edges.set(key, list);
  };
  for (let j = 0; j < g.h; j++) {
    for (let i = 0; i < g.w; i++) {
      if (!inside(i, j)) continue;
      if (!inside(i, j - 1)) add([i, j], [i + 1, j]);
      if (!inside(i + 1, j)) add([i + 1, j], [i + 1, j + 1]);
      if (!inside(i, j + 1)) add([i + 1, j + 1], [i, j + 1]);
      if (!inside(i - 1, j)) add([i, j + 1], [i, j]);
    }
  }
  const loops: Point[][] = [];
  while (edges.size) {
    const [startKey, firstTargets] = edges.entries().next().value!;
    const start = startKey.split(",").map(Number) as Point;
    const loop: Point[] = [start];
    let prev = start;
    let cur = firstTargets.shift()!;
    if (!firstTargets.length) edges.delete(startKey);
    let guard = 0;
    while ((cur[0] !== start[0] || cur[1] !== start[1]) && guard++ < 100_000) {
      loop.push(cur);
      const key = `${cur[0]},${cur[1]}`;
      const targets = edges.get(key);
      if (!targets?.length) break;
      let pick = 0;
      if (targets.length > 1) {
        const dx = cur[0] - prev[0];
        const dy = cur[1] - prev[1];
        const right: Point = [cur[0] - dy, cur[1] + dx];
        const found = targets.findIndex((t) => t[0] === right[0] && t[1] === right[1]);
        pick = found >= 0 ? found : 0;
      }
      const next = targets.splice(pick, 1)[0];
      if (!targets.length) edges.delete(key);
      prev = cur;
      cur = next;
    }
    loops.push(simplify(loop).map(([x, y]) => [x * CELL, y * CELL] as Point));
  }
  return loops.sort((a, b) => Math.abs(polygonArea(b)) - Math.abs(polygonArea(a)));
}

function simplify(loop: Point[]): Point[] {
  const out: Point[] = [];
  const n = loop.length;
  for (let k = 0; k < n; k++) {
    const p = loop[(k + n - 1) % n];
    const c = loop[k];
    const q = loop[(k + 1) % n];
    const cross = (c[0] - p[0]) * (q[1] - c[1]) - (c[1] - p[1]) * (q[0] - c[0]);
    if (cross !== 0) out.push(c);
  }
  return out;
}

export function polygonArea(poly: Point[]): number {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[(i + 1) % poly.length];
    s += x1 * y2 - x2 * y1;
  }
  return s / 2;
}

export function retrace(plan: Plan, g: Grid): { rooms: Room[]; broken: string[] } {
  const broken: string[] = [];
  const rooms: Room[] = [];
  plan.rooms.forEach((room) => {
    const index = g.ids.indexOf(room.id);
    if (index < 0) return;
    const loops = trace(g, index);
    if (!loops.length) return;
    if (loops.length > 1 || components(g, index) > 1) broken.push(room.id);
    rooms.push({ ...room, polygon: loops[0] });
  });
  return { rooms, broken };
}

export function unitEdgeKeys(segments: Segment[]): Set<string> {
  const keys = new Set<string>();
  for (const { a, b } of segments) {
    if (a[1] === b[1]) {
      const j = a[1] / CELL;
      for (let x = Math.min(a[0], b[0]); x < Math.max(a[0], b[0]); x += CELL) keys.add(`h:${x / CELL}:${j}`);
    } else if (a[0] === b[0]) {
      const i = a[0] / CELL;
      for (let y = Math.min(a[1], b[1]); y < Math.max(a[1], b[1]); y += CELL) keys.add(`v:${i}:${y / CELL}`);
    }
  }
  return keys;
}

export function cloneGrid(g: Grid): Grid {
  return { w: g.w, h: g.h, owner: g.owner.slice(), ids: [...g.ids] };
}
