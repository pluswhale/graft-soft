import { CATALOG, isItemType, WALL_THICKNESS } from "./catalog";
import { CELL, ownerAt, rasterize, unitEdgeKeys, type Grid } from "./grid";
import type { DerivedPlan, FurnitureInfo, FurnitureItem, OpeningInfo, Plan, RoomInfo, Vertex, Wall } from "./types";

export interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export function itemSize(item: Pick<FurnitureItem, "type" | "rotation">) {
  const c = isItemType(item.type) ? CATALOG[item.type] : { w: 60, d: 60 };
  return item.rotation % 180 === 0 ? { w: c.w, d: c.d } : { w: c.d, d: c.w };
}

export function itemRect(item: FurnitureItem): Rect {
  const { w, d } = itemSize(item);
  return { x0: item.x - w / 2, y0: item.y - d / 2, x1: item.x + w / 2, y1: item.y + d / 2 };
}

export const rectsOverlap = (a: Rect, b: Rect, pad = 0) =>
  a.x0 < b.x1 + pad && b.x0 < a.x1 + pad && a.y0 < b.y1 + pad && b.y0 < a.y1 + pad;

interface Run {
  axis: "h" | "v";
  line: number;
  start: number;
  end: number;
  a: number;
  b: number;
  lb: boolean;
}

function collectRuns(g: Grid, lbKeys: Set<string>): Run[] {
  const runs: Run[] = [];
  for (let j = 0; j <= g.h; j++) {
    let cur: Run | null = null;
    for (let i = 0; i <= g.w; i++) {
      const a = i < g.w ? ownerAt(g, i, j - 1) : -2;
      const b = i < g.w ? ownerAt(g, i, j) : -2;
      const boundary = i < g.w && a !== b;
      const lb = boundary && (a === -1 || b === -1 || lbKeys.has(`h:${i}:${j}`));
      if (cur && (!boundary || cur.a !== a || cur.b !== b || cur.lb !== lb)) {
        runs.push(cur);
        cur = null;
      }
      if (boundary && !cur) cur = { axis: "h", line: j * CELL, start: i * CELL, end: i * CELL, a, b, lb };
      if (cur) cur.end = (i + 1) * CELL;
    }
  }
  for (let i = 0; i <= g.w; i++) {
    let cur: Run | null = null;
    for (let j = 0; j <= g.h; j++) {
      const a = j < g.h ? ownerAt(g, i - 1, j) : -2;
      const b = j < g.h ? ownerAt(g, i, j) : -2;
      const boundary = j < g.h && a !== b;
      const lb = boundary && (a === -1 || b === -1 || lbKeys.has(`v:${i}:${j}`));
      if (cur && (!boundary || cur.a !== a || cur.b !== b || cur.lb !== lb)) {
        runs.push(cur);
        cur = null;
      }
      if (boundary && !cur) cur = { axis: "v", line: i * CELL, start: j * CELL, end: j * CELL, a, b, lb };
      if (cur) cur.end = (j + 1) * CELL;
    }
  }
  return runs;
}

export function deriveWalls(plan: Plan, g: Grid): Wall[] {
  const runs = collectRuns(g, unitEdgeKeys(plan.loadBearing));
  const groups = new Map<string, Run[]>();
  for (const run of runs) {
    let base: string;
    if (run.a === -1 || run.b === -1) {
      const inside = run.a === -1 ? run.b : run.a;
      const side = run.axis === "h" ? (run.a === -1 ? "n" : "s") : run.a === -1 ? "w" : "e";
      base = `w-${g.ids[inside]}-${side}`;
    } else {
      const pair = [g.ids[run.a], g.ids[run.b]].sort();
      base = `w-${pair[0]}-${pair[1]}`;
    }
    groups.set(base, [...(groups.get(base) ?? []), run]);
  }
  const walls: Wall[] = [];
  for (const [base, list] of groups) {
    list.sort((p, q) => q.end - q.start - (p.end - p.start) || p.line - q.line || p.start - q.start);
    list.forEach((run, k) => {
      const exterior = run.a === -1 || run.b === -1;
      const rooms = [run.a, run.b].filter((x) => x >= 0).map((x) => g.ids[x]);
      walls.push({
        id: k === 0 ? base : `${base}-${k + 1}`,
        axis: run.axis,
        line: run.line,
        start: run.start,
        end: run.end,
        a: rooms[0],
        b: rooms[1] ?? null,
        loadBearing: run.lb,
        exterior,
        thickness: exterior ? WALL_THICKNESS.exterior : run.lb ? WALL_THICKNESS.loadBearing : WALL_THICKNESS.partition,
      });
    });
  }
  return walls.sort((p, q) => p.id.localeCompare(q.id));
}

export const wallLength = (w: Wall) => w.end - w.start;

export function wallEnds(w: Wall): [[number, number], [number, number]] {
  return w.axis === "h"
    ? [
        [w.start, w.line],
        [w.end, w.line],
      ]
    : [
        [w.line, w.start],
        [w.line, w.end],
      ];
}

export function wallBand(w: Wall): Rect {
  const t = w.thickness / 2;
  return w.axis === "h"
    ? { x0: w.start, y0: w.line - t, x1: w.end, y1: w.line + t }
    : { x0: w.line - t, y0: w.start, x1: w.line + t, y1: w.end };
}

export function findWallForOpening(walls: Wall[], o: { axis: "h" | "v"; x: number; y: number; width: number }) {
  const line = o.axis === "h" ? o.y : o.x;
  const c = o.axis === "h" ? o.x : o.y;
  return walls.find((w) => w.axis === o.axis && w.line === line && w.start <= c - o.width / 2 && w.end >= c + o.width / 2) ?? null;
}

function minRun(g: Grid, index: number): number {
  let min = Infinity;
  for (let j = 0; j < g.h; j++) {
    let run = 0;
    for (let i = 0; i <= g.w; i++) {
      if (i < g.w && g.owner[j * g.w + i] === index) run++;
      else if (run) {
        min = Math.min(min, run);
        run = 0;
      }
    }
  }
  for (let i = 0; i < g.w; i++) {
    let run = 0;
    for (let j = 0; j <= g.h; j++) {
      if (j < g.h && g.owner[j * g.w + i] === index) run++;
      else if (run) {
        min = Math.min(min, run);
        run = 0;
      }
    }
  }
  return Number.isFinite(min) ? min * CELL : 0;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function derive(plan: Plan, grid?: Grid): DerivedPlan & { grid: Grid } {
  const g = grid ?? rasterize(plan);
  const walls = deriveWalls(plan, g);

  const rooms: RoomInfo[] = plan.rooms.map((room, index) => {
    let cells = 0;
    let sx = 0;
    let sy = 0;
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (let k = 0; k < g.owner.length; k++) {
      if (g.owner[k] !== index) continue;
      const i = k % g.w;
      const j = (k - i) / g.w;
      cells++;
      sx += i + 0.5;
      sy += j + 0.5;
      x0 = Math.min(x0, i);
      y0 = Math.min(y0, j);
      x1 = Math.max(x1, i + 1);
      y1 = Math.max(y1, j + 1);
    }
    const own = walls.filter((w) => w.a === room.id || w.b === room.id);
    const gross = (cells * CELL * CELL) / 10_000;
    const wallLoss = own.reduce((s, w) => s + (wallLength(w) * w.thickness) / 2, 0) / 10_000;
    return {
      id: room.id,
      name: room.name,
      type: room.type,
      grossArea: round1(gross),
      area: round1(Math.max(0, gross - wallLoss)),
      bbox: { x0: x0 * CELL, y0: y0 * CELL, x1: x1 * CELL, y1: y1 * CELL },
      minWidth: minRun(g, index),
      wallIds: own.map((w) => w.id),
      centroid: cells ? [(sx / cells) * CELL, (sy / cells) * CELL] : [0, 0],
    };
  });

  const openings: OpeningInfo[] = plan.openings.map((o) => {
    const wall = findWallForOpening(walls, o);
    return { ...o, wallId: wall?.id ?? null, rooms: wall ? [wall.a, wall.b].filter((x): x is string => !!x) : [] };
  });

  const furniture: FurnitureInfo[] = plan.furniture.map((f) => {
    const i = Math.floor(f.x / CELL);
    const j = Math.floor(f.y / CELL);
    const owner = ownerAt(g, i, j);
    return {
      ...f,
      roomId: owner >= 0 ? g.ids[owner] : null,
      rect: itemRect(f),
      label: isItemType(f.type) ? CATALOG[f.type].label : f.type,
    };
  });

  const vertexMap = new Map<string, Vertex>();
  for (const w of walls) {
    for (const [x, y] of wallEnds(w)) {
      const key = `${x},${y}`;
      if (!vertexMap.has(key)) vertexMap.set(key, { id: "", x, y });
    }
  }
  const vertices = [...vertexMap.values()].sort((p, q) => p.y - q.y || p.x - q.x);
  vertices.forEach((v, n) => (v.id = `v${n + 1}`));

  return {
    plan,
    grid: g,
    walls,
    vertices,
    rooms,
    openings,
    furniture,
    totalArea: round1(rooms.reduce((s, r) => s + r.area, 0)),
  };
}

export function roomName(plan: Plan, id: string | null) {
  if (!id) return "outside";
  return plan.rooms.find((r) => r.id === id)?.name ?? id;
}
