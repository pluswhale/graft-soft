import { DOOR_LIMITS, ROOM_RULES } from "./catalog";
import { derive, rectsOverlap, roomName, wallBand, type Rect } from "./derive";
import { CELL, ownerAt, unitEdgeKeys, type Grid } from "./grid";
import type { DerivedPlan, OpeningInfo, Plan, Violation, Wall } from "./types";

export function doorZones(o: OpeningInfo, walls: Wall[]): Rect[] {
  if (o.type === "window" || !o.wallId) return [];
  const wall = walls.find((w) => w.id === o.wallId);
  const t = (wall?.thickness ?? 10) / 2;
  const depth = Math.min(o.width, 90);
  const c = o.axis === "h" ? o.x : o.y;
  const line = o.axis === "h" ? o.y : o.x;
  const s = c - o.width / 2;
  const e = c + o.width / 2;
  const bands = [
    [line - t - depth, line - t],
    [line + t, line + t + depth],
  ];
  return bands.map(([p, q]) => (o.axis === "h" ? { x0: s, y0: p, x1: e, y1: q } : { x0: p, y0: s, x1: q, y1: e }));
}

function rectInRoom(g: Grid, index: number, r: Rect) {
  const i0 = Math.floor(r.x0 / CELL);
  const i1 = Math.ceil(r.x1 / CELL);
  const j0 = Math.floor(r.y0 / CELL);
  const j1 = Math.ceil(r.y1 / CELL);
  for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) if (ownerAt(g, i, j) !== index) return false;
  return true;
}

export function validateFurniture(d: DerivedPlan & { grid: Grid }, onlyIds?: Set<string>): Violation[] {
  const out: Violation[] = [];
  const { plan, grid: g, walls, furniture, openings } = d;
  const zones = openings.flatMap((o) => doorZones(o, walls).map((z) => ({ z, o })));
  for (const f of furniture) {
    if (onlyIds && !onlyIds.has(f.id)) continue;
    const index = f.roomId ? g.ids.indexOf(f.roomId) : -1;
    if (index < 0 || !rectInRoom(g, index, f.rect)) {
      out.push({
        code: "out_of_room",
        message: `${f.label} (${f.id}) would not fit inside ${f.roomId ? roomName(plan, f.roomId) : "a room"}.`,
        hint: "Move or remove this item first, or choose a smaller change.",
      });
      continue;
    }
    const wall = walls.find((w) => (w.a === f.roomId || w.b === f.roomId) && rectsOverlap(wallBand(w), f.rect));
    if (wall) {
      out.push({
        code: "furniture_collision",
        message: `${f.label} (${f.id}) would overlap the wall ${wall.id}.`,
        hint: "Move or remove this item first.",
      });
      continue;
    }
    const other = furniture.find((x) => x.id !== f.id && rectsOverlap(x.rect, f.rect));
    if (other) {
      out.push({
        code: "furniture_collision",
        message: `${f.label} (${f.id}) would overlap ${other.label} (${other.id}).`,
        hint: "Remove or move one of the items, or use another spot.",
      });
      continue;
    }
    const blocked = zones.find(({ z }) => rectsOverlap(z, f.rect));
    if (blocked) {
      out.push({
        code: "furniture_blocks_door",
        message: `${f.label} (${f.id}) would block the ${blocked.o.type} ${blocked.o.id}.`,
        hint: "Keep a clear zone in front of doors.",
      });
    }
  }
  return out;
}

export function validate(plan: Plan, prev?: Plan): Violation[] {
  const d = derive(plan);
  const { grid: g, walls, rooms, openings } = d;
  const out: Violation[] = [];

  if (prev) {
    const pd = derive(prev);
    for (let k = 0; k < g.owner.length; k++) {
      if ((g.owner[k] === -1) !== (pd.grid.owner[k] === -1)) {
        out.push({ code: "geometry", message: "The outer outline of the apartment would change.", hint: "Exterior walls are load-bearing and stay where they are." });
        break;
      }
    }
    const lbKeys = unitEdgeKeys(prev.loadBearing);
    const broken = new Set<string>();
    for (const key of lbKeys) {
      const [axis, si, sj] = key.split(":");
      const i = Number(si);
      const j = Number(sj);
      const [a1, b1] = axis === "h" ? [ownerAt(pd.grid, i, j - 1), ownerAt(pd.grid, i, j)] : [ownerAt(pd.grid, i - 1, j), ownerAt(pd.grid, i, j)];
      const [a2, b2] = axis === "h" ? [ownerAt(g, i, j - 1), ownerAt(g, i, j)] : [ownerAt(g, i - 1, j), ownerAt(g, i, j)];
      if (a1 !== b1 && (a2 === b2 || g.ids[a2] === g.ids[b2])) {
        const wall = pd.walls.find((w) => w.loadBearing && !w.exterior && w.axis === axis && w.line === (axis === "h" ? j : i) * CELL && w.start <= (axis === "h" ? i : j) * CELL && w.end > (axis === "h" ? i : j) * CELL);
        if (wall) broken.add(wall.id);
      }
    }
    for (const id of broken) {
      const w = pd.walls.find((x) => x.id === id)!;
      out.push({
        code: "load_bearing",
        message: `Wall ${id} between ${roomName(prev, w.a)} and ${roomName(prev, w.b)} is load-bearing. It cannot be removed or moved.`,
        hint: "Change a partition wall instead, or widen or add a door in a partition.",
      });
    }
  }

  for (const r of rooms) {
    const rule = ROOM_RULES[r.type];
    if (r.grossArea === 0) {
      out.push({ code: "geometry", message: `${r.name} would disappear.`, hint: "Use a smaller distance." });
      continue;
    }
    if (r.area < rule.minArea) {
      out.push({
        code: "min_area",
        message: `${r.name} would be ${r.area} m². The minimum for a ${rule.label.toLowerCase()} is ${rule.minArea} m².`,
        hint: "Use a smaller distance or take space from another room.",
      });
    }
    if (r.minWidth < rule.minWidth) {
      out.push({
        code: "min_width",
        message: `${r.name} would be ${r.minWidth} cm wide at its narrowest point. The minimum for a ${rule.label.toLowerCase()} is ${rule.minWidth} cm.`,
        hint: "Use a smaller distance.",
      });
    }
  }

  const placed: OpeningInfo[] = [];
  for (const o of openings) {
    const wall = walls.find((w) => w.id === o.wallId);
    if (!wall) {
      out.push({
        code: "opening_invalid",
        message: `${o.type === "window" ? "Window" : "Door"} ${o.id} would no longer sit on a straight wall.`,
        hint: "Move or remove this opening first, or choose a different change.",
      });
      continue;
    }
    const c = o.axis === "h" ? o.x : o.y;
    if (c - o.width / 2 < wall.start + 10 || c + o.width / 2 > wall.end - 10) {
      out.push({ code: "opening_invalid", message: `${o.id} would be too close to the end of wall ${wall.id}.`, hint: "Keep at least 10 cm to the corner." });
    }
    if (o.type === "window" && !wall.exterior) out.push({ code: "opening_invalid", message: `Window ${o.id} must be on an exterior wall.` });
    if (o.type === "entrance" && !wall.exterior) out.push({ code: "opening_invalid", message: `The entrance door must be on an exterior wall.` });
    if (o.type === "door" && wall.exterior) out.push({ code: "opening_invalid", message: `Door ${o.id} cannot lead outside. Only the entrance is on an exterior wall.` });
    const limits = DOOR_LIMITS[o.type];
    const bathroom = o.type === "door" && o.rooms.some((id) => rooms.find((r) => r.id === id)?.type === "bathroom");
    const min = bathroom ? DOOR_LIMITS.bathroomDoorMin : limits.min;
    if (o.width < min || o.width > limits.max) {
      out.push({
        code: "door_width",
        message: `${o.type === "window" ? "Window" : "Door"} width must be ${min}–${limits.max} cm (got ${o.width} cm).`,
      });
    }
    const clash = placed.find((p) => p.wallId === o.wallId && Math.abs((p.axis === "h" ? p.x : p.y) - c) < (p.width + o.width) / 2 + 20);
    if (clash) out.push({ code: "opening_invalid", message: `${o.id} would overlap ${clash.id}.`, hint: "Keep at least 20 cm between openings." });
    placed.push(o);
  }

  const entrance = openings.find((o) => o.type === "entrance" && o.rooms[0]);
  if (entrance) {
    const reached = new Set<string>([entrance.rooms[0]]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const o of openings) {
        if (o.type !== "door" || o.rooms.length !== 2) continue;
        const [p, q] = o.rooms;
        if (reached.has(p) !== reached.has(q)) {
          reached.add(reached.has(p) ? q : p);
          grew = true;
        }
      }
    }
    for (const r of rooms) {
      if (!reached.has(r.id)) {
        out.push({
          code: "unreachable",
          message: `${r.name} would have no door to the rest of the apartment.`,
          hint: `Add a door between ${r.name} and a neighboring room.`,
        });
      }
    }
  }

  out.push(...validateFurniture(d));
  return out;
}
