import { CATALOG, type ItemType } from "./catalog";
import { derive, itemRect, rectsOverlap, wallBand, type Rect } from "./derive";
import { CELL, ownerAt, type Grid } from "./grid";
import type { FurnitureInfo, Plan, Rotation } from "./types";
import { doorZones } from "./validate";

export type Anchor = "auto" | "north" | "south" | "east" | "west" | "center";

interface Candidate {
  x: number;
  y: number;
  rotation: Rotation;
  wallSide: "north" | "south" | "east" | "west" | null;
  wallMid: number;
}

const FACING: Record<Rotation, [number, number]> = { 0: [0, 1], 90: [-1, 0], 180: [0, -1], 270: [1, 0] };

function rectInRoom(g: Grid, index: number, r: Rect) {
  if (r.x0 < 0 || r.y0 < 0) return false;
  const i0 = Math.floor(r.x0 / CELL);
  const i1 = Math.ceil(r.x1 / CELL);
  const j0 = Math.floor(r.y0 / CELL);
  const j1 = Math.ceil(r.y1 / CELL);
  for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) if (ownerAt(g, i, j) !== index) return false;
  return true;
}

const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);

export function placeItem(plan: Plan, roomId: string, type: ItemType, anchor: Anchor): { x: number; y: number; rotation: Rotation } | null {
  const d = derive(plan);
  const g = d.grid;
  const index = g.ids.indexOf(roomId);
  const room = d.rooms.find((r) => r.id === roomId);
  if (index < 0 || !room) return null;
  const item = CATALOG[type];
  const walls = d.walls.filter((w) => w.a === roomId || w.b === roomId);
  const bands = walls.map(wallBand);
  const zones = d.openings.flatMap((o) => doorZones(o, d.walls));
  const windows = d.openings.filter((o) => o.type === "window");
  const inRoom = d.furniture.filter((f) => f.roomId === roomId);
  const others = d.furniture;
  const find = (t: string) => inRoom.find((f) => f.type === t);
  const sofa = find("sofa");
  const coffee = find("coffee_table");
  const bed = find("bed_double") ?? find("bed_single");
  const desk = find("desk");
  const counter = find("kitchen_counter");

  const candidates: Candidate[] = [];
  const g0 = (v: number) => Math.round(v / 5) * 5;

  if (item.placement !== "center") {
    for (const w of walls) {
      const mid = (w.start + w.end) / 2;
      const l = w.line / CELL;
      const s = Math.floor(mid / CELL);
      const before = w.axis === "v" ? ownerAt(g, l - 1, s) : ownerAt(g, s, l - 1);
      const roomBefore = before === index;
      const t = w.thickness / 2;
      const along = item.w;
      const offset = t + item.d / 2 + 1;
      const center = roomBefore ? w.line - offset : w.line + offset;
      const rotation: Rotation = w.axis === "h" ? (roomBefore ? 180 : 0) : roomBefore ? 90 : 270;
      const side = w.axis === "h" ? (roomBefore ? "south" : "north") : roomBefore ? "east" : "west";
      const positions: number[] = [];
      if (item.placement === "corner") positions.push(w.start + along / 2 + 1, w.end - along / 2 - 1);
      else for (let p = w.start + along / 2; p <= w.end - along / 2; p += 10) positions.push(p);
      for (const p of positions) {
        candidates.push({
          x: g0(w.axis === "h" ? p : center),
          y: g0(w.axis === "h" ? center : p),
          rotation,
          wallSide: side,
          wallMid: mid,
        });
      }
    }
  }
  if (item.placement !== "wall") {
    for (let y = room.bbox.y0; y <= room.bbox.y1; y += 10) {
      for (let x = room.bbox.x0; x <= room.bbox.x1; x += 10) {
        for (const rotation of [0, 90, 180, 270] as Rotation[]) candidates.push({ x, y, rotation, wallSide: null, wallMid: 0 });
      }
    }
  }

  let best: { c: Candidate; score: number } | null = null;
  for (const c of candidates) {
    const rect = itemRect({ id: "", type, x: c.x, y: c.y, rotation: c.rotation });
    if (!rectInRoom(g, index, rect)) continue;
    if (bands.some((b) => rectsOverlap(b, rect))) continue;
    if (others.some((f) => rectsOverlap(f.rect, rect, 2))) continue;
    if (zones.some((z) => rectsOverlap(z, rect))) continue;

    const [fx, fy] = FACING[c.rotation];
    let score = 0;
    const front: Rect =
      c.rotation === 0
        ? { x0: rect.x0, y0: rect.y1, x1: rect.x1, y1: rect.y1 + 70 }
        : c.rotation === 180
          ? { x0: rect.x0, y0: rect.y0 - 70, x1: rect.x1, y1: rect.y0 }
          : c.rotation === 90
            ? { x0: rect.x0 - 70, y0: rect.y0, x1: rect.x0, y1: rect.y1 }
            : { x0: rect.x1, y0: rect.y0, x1: rect.x1 + 70, y1: rect.y1 };
    if (c.wallSide && (!rectInRoom(g, index, front) || others.some((f) => rectsOverlap(f.rect, front)))) score -= 300;
    if (zones.some((z) => rectsOverlap(z, rect, 30))) score -= 120;

    if (anchor !== "auto") {
      if (anchor === "center") score += c.wallSide ? -200 : 0;
      else if (c.wallSide === anchor) score += 400;
      else if (c.wallSide) score -= 100;
    }
    if (c.wallSide) score -= Math.abs((c.wallSide === "north" || c.wallSide === "south" ? c.x : c.y) - c.wallMid) * 0.5;
    if (item.h > 120 && windows.some((w) => rectsOverlap({ x0: w.x - w.width / 2 - (w.axis === "v" ? 40 : 0), y0: w.y - w.width / 2 - (w.axis === "h" ? 40 : 0), x1: w.x + w.width / 2 + (w.axis === "v" ? 40 : 0), y1: w.y + w.width / 2 + (w.axis === "h" ? 40 : 0) }, rect))) score -= 500;

    const [cx, cy] = room.centroid;
    const nearest = (f: FurnitureInfo | undefined, k: number, gap = 0) => (f ? -Math.abs(dist(c.x, c.y, f.x, f.y) - gap) * k : 0);
    const facing = (f: FurnitureInfo | undefined) => {
      if (!f) return 0;
      const vx = f.x - c.x;
      const vy = f.y - c.y;
      const len = Math.hypot(vx, vy) || 1;
      return ((vx * fx + vy * fy) / len) * 150;
    };

    switch (type) {
      case "sofa": {
        let depth = 0;
        const ox = c.x + fx * (item.d / 2);
        const oy = c.y + fy * (item.d / 2);
        while (depth < 1500 && ownerAt(g, Math.floor((ox + fx * depth) / CELL), Math.floor((oy + fy * depth) / CELL)) === index) depth += 10;
        score -= Math.abs(depth - 400) * 0.8;
        score -= dist(c.x, c.y, cx, cy) * 0.1;
        if (counter) score += Math.min(dist(c.x, c.y, counter.x, counter.y), 500) * 0.6;
        break;
      }
      case "tv_unit":
        if (sofa) score += facing(sofa) * 2 - Math.abs(dist(c.x, c.y, sofa.x, sofa.y) - 300) * 0.5 - Math.abs((fx !== 0 ? c.y - sofa.y : c.x - sofa.x)) * 1.5;
        break;
      case "coffee_table":
        if (sofa) {
          const [sx, sy] = FACING[sofa.rotation];
          const tx = sofa.x + sx * (CATALOG.sofa.d / 2 + 40 + item.d / 2);
          const ty = sofa.y + sy * (CATALOG.sofa.d / 2 + 40 + item.d / 2);
          score -= dist(c.x, c.y, tx, ty) * 3;
          if (c.rotation % 180 !== sofa.rotation % 180) score -= 200;
        } else score -= dist(c.x, c.y, cx, cy);
        break;
      case "armchair":
        if (coffee && sofa) {
          const [sx, sy] = FACING[sofa.rotation];
          const off = CATALOG.coffee_table.w / 2 + item.d / 2 + 35;
          score -= Math.min(dist(c.x, c.y, coffee.x - sy * off, coffee.y + sx * off), dist(c.x, c.y, coffee.x + sy * off, coffee.y - sx * off)) * 3;
          score += facing(coffee);
        } else if (coffee) score += nearest(coffee, 2, 110) + facing(coffee);
        else if (sofa) score += nearest(sofa, 1, 180) + facing(sofa);
        else score -= dist(c.x, c.y, cx, cy) * 0.5;
        break;
      case "dining_set_4":
      case "dining_set_6":
        if (counter) score += nearest(counter, 1.5, 200);
        else score -= dist(c.x, c.y, cx, cy);
        if (sofa) score += Math.min(dist(c.x, c.y, sofa.x, sofa.y), 400) * 0.8;
        if (c.rotation % 180 !== 0) score -= 20;
        break;
      case "nightstand":
        if (bed) {
          const b = CATALOG[bed.type as ItemType];
          const [bx, by] = FACING[bed.rotation];
          const hx = bed.x - bx * (b.d / 2 - 22);
          const hy = bed.y - by * (b.d / 2 - 22);
          const off = b.w / 2 + item.w / 2 + 5;
          const target = Math.min(dist(c.x, c.y, hx - by * off, hy + bx * off), dist(c.x, c.y, hx + by * off, hy - bx * off));
          score -= target * 3;
          if (c.rotation !== bed.rotation) score -= 300;
        }
        break;
      case "bed_double":
      case "bed_single":
        score += c.wallSide && windows.some((w) => w.axis === (c.wallSide === "north" || c.wallSide === "south" ? "h" : "v")) ? -40 : 0;
        break;
      case "office_chair":
        if (desk) score += nearest(desk, 4, 55) + facing(desk);
        break;
      default:
        score -= dist(c.x, c.y, cx, cy) * 0.05;
    }
    if (!best || score > best.score) best = { c, score };
  }
  return best ? { x: best.c.x, y: best.c.y, rotation: best.c.rotation } : null;
}
