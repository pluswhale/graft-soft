import { CATALOG, isItemType, ITEM_TYPES, ROOM_RULES, ROOM_TYPES } from "./catalog";
import { derive, roomName, wallLength } from "./derive";
import { CELL, cloneGrid, ownerAt, rasterize, retrace, snap, type Grid } from "./grid";
import { placeItem, type Anchor } from "./place";
import type { Opening, Plan, Room, RoomType, Rotation, Violation, Wall } from "./types";
import { validate, validateFurniture } from "./validate";

export type OpResult =
  | { ok: true; plan: Plan; summary: string; focus: string[] }
  | { ok: false; violations: Violation[] };

const fail = (code: Violation["code"], message: string, hint?: string): OpResult => ({ ok: false, violations: [{ code, message, hint }] });

const clonePlan = (plan: Plan): Plan => structuredClone(plan);

function commit(prev: Plan, next: Plan, summary: string, focus: string[]): OpResult {
  const violations = validate(next, prev);
  if (violations.length) return { ok: false, violations: dedupe(violations) };
  return { ok: true, plan: next, summary, focus };
}

function dedupe(list: Violation[]) {
  const seen = new Set<string>();
  return list.filter((v) => (seen.has(v.message) ? false : (seen.add(v.message), true)));
}

function rebuild(plan: Plan, g: Grid): Plan | Violation {
  const { rooms, broken } = retrace(plan, g);
  if (broken.length) {
    return { code: "geometry", message: `${broken.map((id) => roomName(plan, id)).join(", ")} would be split into separate pieces.`, hint: "Choose a different distance or wall." };
  }
  return { ...plan, rooms };
}

const isViolation = (x: Plan | Violation): x is Violation => "code" in x;

function cellRange(axis: "h" | "v", line: number, start: number, end: number, from: number, to: number) {
  const cells: [number, number][] = [];
  for (let s = start; s < end; s += CELL) {
    for (let p = Math.min(from, to); p < Math.max(from, to); p += CELL) {
      cells.push(axis === "v" ? [p / CELL, s / CELL] : [s / CELL, p / CELL]);
    }
  }
  return cells;
}

function sideOf(g: Grid, wall: Wall, roomIndex: number): -1 | 1 {
  const mid = (wall.start + wall.end) / 2;
  const s = Math.floor(mid / CELL);
  const l = wall.line / CELL;
  const before = wall.axis === "v" ? ownerAt(g, l - 1, s) : ownerAt(g, s, l - 1);
  return before === roomIndex ? -1 : 1;
}

function shiftOpenings(plan: Plan, pick: (o: Opening) => boolean, axis: "h" | "v", delta: number) {
  for (const o of plan.openings) {
    if (!pick(o)) continue;
    if (axis === "v") o.x += delta;
    else o.y += delta;
  }
}

const listIds = (items: { id: string }[]) => items.map((x) => x.id).join(", ");

function needRoom(plan: Plan, id: string): Room | OpResult {
  const room = plan.rooms.find((r) => r.id === id);
  return room ?? fail("not_found", `Room "${id}" does not exist.`, `Known rooms: ${listIds(plan.rooms)}.`);
}

const isRoom = (x: Room | OpResult): x is Room => "polygon" in x;

function moveWallOnce(plan: Plan, args: { wall_id: string; toward_room_id: string; distance_cm: number }): OpResult {
  const d = derive(plan);
  const wall = d.walls.find((w) => w.id === args.wall_id);
  if (!wall) return fail("not_found", `Wall "${args.wall_id}" does not exist.`, "Use describe_plan to see wall ids.");
  if (wall.exterior) return fail("load_bearing", `Wall ${wall.id} is an exterior wall. Exterior walls are load-bearing and cannot be moved.`, "Move an interior partition instead.");
  if (wall.loadBearing) {
    return fail(
      "load_bearing",
      `Wall ${wall.id} between ${roomName(plan, wall.a)} and ${roomName(plan, wall.b)} is load-bearing. It cannot be moved.`,
      "Move a partition wall of one of these rooms instead.",
    );
  }
  if (args.toward_room_id !== wall.a && args.toward_room_id !== wall.b) {
    return fail("invalid_argument", `toward_room_id must be one of the rooms on this wall: ${wall.a}, ${wall.b}.`);
  }
  const dist = snap(Math.abs(args.distance_cm));
  if (!dist || dist > 400) return fail("invalid_argument", "distance_cm must be between 10 and 400.");

  const g = cloneGrid(d.grid);
  const shrinking = g.ids.indexOf(args.toward_room_id);
  const growing = g.ids.indexOf(args.toward_room_id === wall.a ? wall.b! : wall.a);
  const dir = sideOf(g, wall, shrinking);
  const cells = cellRange(wall.axis, wall.line, wall.start, wall.end, wall.line, wall.line + dir * dist);
  const foreign = cells.find(([i, j]) => ownerAt(g, i, j) !== shrinking);
  if (foreign) {
    const owner = ownerAt(g, foreign[0], foreign[1]);
    return fail(
      "geometry",
      `Moving ${wall.id} by ${dist} cm would cut into ${owner < 0 ? "the exterior wall" : roomName(plan, g.ids[owner])}.`,
      `${roomName(plan, args.toward_room_id)} is not deep enough along the whole wall. Try a smaller distance.`,
    );
  }
  for (const [i, j] of cells) g.owner[j * g.w + i] = growing;
  const next = rebuild(clonePlan(plan), g);
  if (isViolation(next)) return { ok: false, violations: [next] };
  const moved = new Set(d.openings.filter((o) => o.wallId === wall.id).map((o) => o.id));
  shiftOpenings(next, (o) => moved.has(o.id), wall.axis === "v" ? "v" : "h", dir * dist);
  return commit(
    plan,
    next,
    `Moved ${wall.id} ${dist} cm into ${roomName(plan, args.toward_room_id)}.`,
    [wall.a, wall.b!],
  );
}

type Side = "north" | "south" | "east" | "west";

function resizeRoomOnce(plan: Plan, args: { room_id: string; side: Side; delta_cm: number }): OpResult {
  const room = needRoom(plan, args.room_id);
  if (!isRoom(room)) return room;
  if (!["north", "south", "east", "west"].includes(args.side)) return fail("invalid_argument", "side must be north, south, east or west.");
  const delta = snap(args.delta_cm);
  if (!delta || Math.abs(delta) > 400) return fail("invalid_argument", "delta_cm must be between -400 and 400 and not 0.");

  const d = derive(plan);
  const info = d.rooms.find((r) => r.id === room.id)!;
  const g = cloneGrid(d.grid);
  const index = g.ids.indexOf(room.id);
  const axis: "h" | "v" = args.side === "east" || args.side === "west" ? "v" : "h";
  const outward = args.side === "east" || args.side === "south" ? 1 : -1;
  const line = { east: info.bbox.x1, west: info.bbox.x0, south: info.bbox.y1, north: info.bbox.y0 }[args.side];
  const l = line / CELL;
  const span: number[] = [];
  const max = axis === "v" ? g.h : g.w;
  for (let s = 0; s < max; s++) {
    const inner = axis === "v" ? ownerAt(g, outward > 0 ? l - 1 : l, s) : ownerAt(g, s, outward > 0 ? l - 1 : l);
    if (inner === index) span.push(s);
  }
  const n = Math.abs(delta) / CELL;
  const at = (s: number, p: number) => (axis === "v" ? [p, s] : [s, p]) as [number, number];
  const affected = new Set<string>();

  for (const s of span) {
    const beyond = at(s, outward > 0 ? l : l - 1);
    const neighbor = ownerAt(g, ...beyond);
    if (neighbor < 0) {
      return fail(
        "load_bearing",
        `The ${args.side} side of ${room.name} is an exterior wall. Exterior walls are load-bearing and cannot be moved.`,
        "Grow the room toward an interior neighbor instead.",
      );
    }
    for (let k = 0; k < n; k++) {
      const p = delta > 0 ? (outward > 0 ? l + k : l - 1 - k) : outward > 0 ? l - 1 - k : l + k;
      const [i, j] = at(s, p);
      const owner = ownerAt(g, i, j);
      if (delta > 0) {
        if (owner < 0) return fail("geometry", `${room.name} cannot grow ${delta} cm to the ${args.side}: it would reach the exterior wall.`, "Use a smaller distance.");
        if (owner !== index) {
          affected.add(g.ids[owner]);
          g.owner[j * g.w + i] = index;
        }
      } else {
        if (owner !== index) return fail("geometry", `${room.name} is not deep enough to shrink by ${-delta} cm.`);
        g.owner[j * g.w + i] = neighbor;
        affected.add(g.ids[neighbor]);
      }
    }
  }
  const next = rebuild(clonePlan(plan), g);
  if (isViolation(next)) return { ok: false, violations: [next] };
  const sideWalls = new Set(
    d.walls.filter((w) => w.axis === axis && w.line === line && (w.a === room.id || w.b === room.id)).map((w) => w.id),
  );
  const moved = new Set(d.openings.filter((o) => o.wallId && sideWalls.has(o.wallId)).map((o) => o.id));
  shiftOpenings(next, (o) => moved.has(o.id), axis, outward * delta);
  const names = [...affected].map((id) => roomName(plan, id)).join(", ");
  return commit(
    plan,
    next,
    `${delta > 0 ? "Extended" : "Reduced"} ${room.name} by ${Math.abs(delta)} cm on the ${args.side} side${names ? ` (${delta > 0 ? "taken from" : "given to"} ${names})` : ""}.`,
    [room.id, ...affected],
  );
}

const SEARCHABLE = new Set<Violation["code"]>(["min_area", "min_width", "geometry", "opening_invalid", "unreachable", "out_of_room", "furniture_collision", "furniture_blocks_door"]);

function withLargestValid(result: OpResult, distance: number, attempt: (d: number) => OpResult, unit: string): OpResult {
  if (result.ok || !result.violations.some((v) => SEARCHABLE.has(v.code)) || result.violations.some((v) => v.code === "load_bearing")) return result;
  for (let d = distance - CELL; d >= CELL; d -= CELL) {
    if (attempt(d).ok) {
      return { ok: false, violations: [{ ...result.violations[0], hint: `The largest ${unit} that passes all rules is ${d} cm.` }, ...result.violations.slice(1)] };
    }
  }
  const blocker = result.violations.find((v) => v.code === "out_of_room" || v.code === "furniture_collision" || v.code === "opening_invalid");
  return {
    ok: false,
    violations: [
      { ...result.violations[0], hint: blocker ? `No distance works in this direction until the blocking item is moved or removed. ${result.violations[0].hint ?? ""}`.trim() : "No distance works in this direction." },
      ...result.violations.slice(1),
    ],
  };
}

export function moveWall(plan: Plan, args: { wall_id: string; toward_room_id: string; distance_cm: number }): OpResult {
  const distance = snap(Math.abs(args.distance_cm));
  return withLargestValid(moveWallOnce(plan, args), distance, (d) => moveWallOnce(plan, { ...args, distance_cm: d }), "distance");
}

export function resizeRoom(plan: Plan, args: { room_id: string; side: Side; delta_cm: number }): OpResult {
  const delta = snap(args.delta_cm);
  const sign = Math.sign(delta) || 1;
  return withLargestValid(resizeRoomOnce(plan, args), Math.abs(delta), (d) => resizeRoomOnce(plan, { ...args, delta_cm: sign * d }), "change");
}

function inferMergedType(a: RoomType, b: RoomType): RoomType {
  const pair = new Set([a, b]);
  if (pair.has("kitchen") && (pair.has("living") || pair.has("kitchen_living"))) return "kitchen_living";
  return a;
}

export function mergeRooms(plan: Plan, args: { room_a: string; room_b: string; new_name?: string }): OpResult {
  const a = needRoom(plan, args.room_a);
  if (!isRoom(a)) return a;
  const b = needRoom(plan, args.room_b);
  if (!isRoom(b)) return b;
  if (a.id === b.id) return fail("invalid_argument", "Pick two different rooms.");
  const d = derive(plan);
  const between = d.walls.filter((w) => (w.a === a.id && w.b === b.id) || (w.a === b.id && w.b === a.id));
  if (!between.length) return fail("not_adjacent", `${a.name} and ${b.name} do not share a wall.`, "Only neighboring rooms can be merged.");
  const lb = between.find((w) => w.loadBearing);
  if (lb) {
    return fail(
      "load_bearing",
      `The wall between ${a.name} and ${b.name} (${lb.id}) is load-bearing. It cannot be removed.`,
      `Keep the wall. You can widen the door between them, or take space from a neighbor through a partition wall.`,
    );
  }
  const g = cloneGrid(d.grid);
  const ia = g.ids.indexOf(a.id);
  const ib = g.ids.indexOf(b.id);
  for (let k = 0; k < g.owner.length; k++) if (g.owner[k] === ib) g.owner[k] = ia;
  g.ids[ib] = "__removed__";
  const base = clonePlan(plan);
  const type = inferMergedType(a.type, b.type);
  const requested = args.new_name?.trim();
  const rename = requested && ![a.name, b.name].some((n) => n.toLowerCase() === requested.toLowerCase()) ? requested : null;
  base.rooms = base.rooms.filter((r) => r.id !== b.id).map((r) => (r.id === a.id ? { ...r, type, name: rename || (type !== a.type ? ROOM_RULES[type].label : a.name) } : r));
  const g2 = { ...g, ids: g.ids };
  const next = rebuild(base, g2);
  if (isViolation(next)) return { ok: false, violations: [next] };
  const removedWalls = new Set(between.map((w) => w.id));
  const removedDoors = d.openings.filter((o) => o.wallId && removedWalls.has(o.wallId)).map((o) => o.id);
  next.openings = next.openings.filter((o) => !removedDoors.includes(o.id));
  const merged = next.rooms.find((r) => r.id === a.id)!;
  return commit(
    plan,
    next,
    `Merged ${a.name} and ${b.name} into ${merged.name}. Removed ${between.map((w) => w.id).join(", ")}${removedDoors.length ? ` and door ${removedDoors.join(", ")}` : ""}.`,
    [a.id],
  );
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 24) || "room";

function uniqueRoomId(plan: Plan, name: string) {
  const base = slug(name);
  let id = base;
  for (let n = 2; plan.rooms.some((r) => r.id === id); n++) id = `${base}-${n}`;
  return id;
}

function splitAt(plan: Plan, room: Room, d: ReturnType<typeof derive>, vertical: boolean, cut: number, newId: string, newRoom: Room, remainingType: RoomType): OpResult {
  const g = cloneGrid(d.grid);
  const index = g.ids.indexOf(room.id);
  g.ids.push(newId);
  const newIndex = g.ids.length - 1;
  for (let k = 0; k < g.owner.length; k++) {
    if (g.owner[k] !== index) continue;
    const i = k % g.w;
    const j = (k - i) / g.w;
    if ((vertical ? i : j) * CELL >= cut) g.owner[k] = newIndex;
  }
  const base = clonePlan(plan);
  base.rooms = base.rooms.map((r) => (r.id === room.id && remainingType !== r.type ? { ...r, type: remainingType, name: ROOM_RULES[remainingType].label } : r));
  base.rooms.push(newRoom);
  const next = rebuild(base, g);
  if (isViolation(next)) return { ok: false, violations: [next] };
  const nd = derive(next);
  const newWall = nd.walls.filter((w) => (w.a === room.id && w.b === newId) || (w.b === room.id && w.a === newId)).sort((p, q) => wallLength(q) - wallLength(p))[0];
  if (!newWall) return fail("geometry", "The split did not produce a wall between the two parts.");
  next.seq += 1;
  const door: Opening = { id: `d${next.seq}`, type: "door", axis: newWall.axis, x: 0, y: 0, width: 80 };
  const mid = snap((newWall.start + newWall.end) / 2);
  const offsets = [0];
  for (let k = 10; k < wallLength(newWall); k += 10) offsets.push(k, -k);
  let lastViolations: Violation[] = [];
  for (const off of offsets) {
    const c = mid + off;
    if (c - 40 < newWall.start + 10 || c + 40 > newWall.end - 10) continue;
    const attempt = clonePlan(next);
    attempt.openings.push({ ...door, x: newWall.axis === "h" ? c : newWall.line, y: newWall.axis === "h" ? newWall.line : c });
    const violations = validate(attempt, plan);
    if (!violations.length) {
      return {
        ok: true,
        plan: attempt,
        summary: `Split ${room.name} with a new partition ${newWall.id} at ${vertical ? "x" : "y"}=${cut} and created ${newRoom.name} (id ${newId}) with an 80 cm door ${door.id}.${remainingType !== room.type ? ` The rest is now a ${ROOM_RULES[remainingType].label.toLowerCase()}.` : ""}`,
        focus: [room.id, newId],
      };
    }
    lastViolations = violations;
  }
  return { ok: false, violations: dedupe(lastViolations.length ? lastViolations : [{ code: "geometry", message: "There is no room for a door in the new wall." }]) };
}

export function splitRoom(
  plan: Plan,
  args: { room_id: string; orientation?: "auto" | "vertical" | "horizontal"; ratio?: number; new_room_name: string; new_room_type: RoomType },
): OpResult {
  const room = needRoom(plan, args.room_id);
  if (!isRoom(room)) return room;
  if (!ROOM_TYPES.includes(args.new_room_type)) return fail("invalid_argument", `new_room_type must be one of: ${ROOM_TYPES.join(", ")}.`);
  const ratio = args.ratio === undefined || args.ratio === null ? 0.5 : Number(args.ratio);
  if (!(ratio >= 0.2 && ratio <= 0.8)) return fail("invalid_argument", "ratio must be between 0.2 and 0.8.");
  const d = derive(plan);
  const info = d.rooms.find((r) => r.id === room.id)!;
  const vertical = args.orientation === "vertical" || (args.orientation !== "horizontal" && info.bbox.x1 - info.bbox.x0 > info.bbox.y1 - info.bbox.y0);
  const [lo, hi] = vertical ? [info.bbox.x0, info.bbox.x1] : [info.bbox.y0, info.bbox.y1];
  const newId = uniqueRoomId(plan, args.new_room_name || ROOM_RULES[args.new_room_type].label);
  const newRoom: Room = { id: newId, name: args.new_room_name?.trim() || ROOM_RULES[args.new_room_type].label, type: args.new_room_type, polygon: [] };
  const remainingType: RoomType = room.type === "kitchen_living" ? (args.new_room_type === "kitchen" ? "living" : args.new_room_type === "living" ? "kitchen" : room.type) : room.type;
  const target = snap(lo + (hi - lo) * ratio);
  const reach = Math.round(((hi - lo) * 0.15) / CELL) * CELL;
  let first: OpResult | null = null;
  for (let off = 0; off <= reach; off += CELL) {
    for (const cut of off ? [target + off, target - off] : [target]) {
      if (cut <= lo + 100 || cut >= hi - 100) continue;
      const r = splitAt(plan, room, d, vertical, cut, newId, newRoom, remainingType);
      if (r.ok) return off ? { ...r, summary: `${r.summary} The requested position was moved by ${off} cm to keep the plan valid.` } : r;
      first ??= r;
    }
  }
  return first ?? fail("geometry", `${room.name} is too small to split this way.`);
}

export function addOpening(plan: Plan, args: { wall_id: string; type: "door" | "window"; width_cm: number; position?: number }): OpResult {
  const d = derive(plan);
  const wall = d.walls.find((w) => w.id === args.wall_id);
  if (!wall) return fail("not_found", `Wall "${args.wall_id}" does not exist.`, "Use describe_plan to see wall ids.");
  if (args.type !== "door" && args.type !== "window") return fail("invalid_argument", "type must be door or window.");
  if (args.type === "window" && !wall.exterior) return fail("opening_invalid", "Windows can only be added to exterior walls.");
  if (args.type === "door" && wall.exterior) return fail("opening_invalid", "Only the existing entrance can be on an exterior wall.");
  if (args.type === "door" && wall.loadBearing) {
    return fail(
      "load_bearing",
      `Wall ${wall.id} is load-bearing. A new opening in it needs a structural engineer's approval, so this demo does not allow it.`,
      "Add the door in a partition wall of the same room.",
    );
  }
  const width = snap(args.width_cm, 5);
  const pos = Math.min(1, Math.max(0, args.position ?? 0.5));
  const half = width / 2;
  const c = snap(Math.min(wall.end - 10 - half, Math.max(wall.start + 10 + half, wall.start + (wall.end - wall.start) * pos)), 5);
  const next = clonePlan(plan);
  next.seq += 1;
  const id = `${args.type === "door" ? "d" : "win"}${next.seq}`;
  next.openings.push({ id, type: args.type, axis: wall.axis, x: wall.axis === "h" ? c : wall.line, y: wall.axis === "h" ? wall.line : c, width });
  return commit(plan, next, `Added a ${width} cm ${args.type} ${id} in ${wall.id}.`, [wall.a, ...(wall.b ? [wall.b] : [])]);
}

export function resizeOpening(plan: Plan, args: { opening_id: string; width_cm: number }): OpResult {
  const o = plan.openings.find((x) => x.id === args.opening_id);
  if (!o) return fail("not_found", `Opening "${args.opening_id}" does not exist.`);
  const next = clonePlan(plan);
  next.openings.find((x) => x.id === o.id)!.width = snap(args.width_cm, 5);
  return commit(plan, next, `Changed the width of ${o.id} to ${snap(args.width_cm, 5)} cm.`, []);
}

export function removeOpening(plan: Plan, args: { opening_id: string }): OpResult {
  const o = plan.openings.find((x) => x.id === args.opening_id);
  if (!o) return fail("not_found", `Opening "${args.opening_id}" does not exist.`, `Known openings: ${listIds(plan.openings)}.`);
  if (o.type === "entrance") return fail("invalid_argument", "The entrance door cannot be removed.");
  const next = clonePlan(plan);
  next.openings = next.openings.filter((x) => x.id !== o.id);
  return commit(plan, next, `Removed ${o.type} ${o.id}.`, []);
}

export function placeFurniture(plan: Plan, args: { room_id: string; item_type: string; anchor?: Anchor }): OpResult {
  const room = needRoom(plan, args.room_id);
  if (!isRoom(room)) return room;
  if (!isItemType(args.item_type)) return fail("invalid_argument", `Unknown item_type "${args.item_type}".`, `Use one of: ${ITEM_TYPES.join(", ")}.`);
  const item = CATALOG[args.item_type];
  if (!(item.rooms as RoomType[]).includes(room.type)) {
    return fail("invalid_argument", `A ${item.label.toLowerCase()} does not belong in a ${ROOM_RULES[room.type].label.toLowerCase()}.`);
  }
  const spot = placeItem(plan, room.id, args.item_type, args.anchor ?? "auto");
  if (!spot) {
    return fail("no_space", `There is no free spot for a ${item.label.toLowerCase()} in ${room.name}.`, "Remove something first or choose a smaller item.");
  }
  const next = clonePlan(plan);
  next.seq += 1;
  const id = `f${next.seq}`;
  next.furniture.push({ id, type: args.item_type, x: spot.x, y: spot.y, rotation: spot.rotation });
  return commit(plan, next, `Placed ${item.label.toLowerCase()} ${id} in ${room.name}.`, [room.id]);
}

export function removeFurniture(plan: Plan, args: { furniture_id: string }): OpResult {
  const f = plan.furniture.find((x) => x.id === args.furniture_id);
  if (!f) return fail("not_found", `Furniture "${args.furniture_id}" does not exist.`, `Known items: ${listIds(plan.furniture)}.`);
  const next = clonePlan(plan);
  next.furniture = next.furniture.filter((x) => x.id !== f.id);
  return commit(plan, next, `Removed ${isItemType(f.type) ? CATALOG[f.type].label.toLowerCase() : f.type} ${f.id}.`, []);
}

export function moveFurniture(plan: Plan, args: { furniture_id: string; x: number; y: number; rotation?: Rotation }): OpResult {
  const f = plan.furniture.find((x) => x.id === args.furniture_id);
  if (!f) return fail("not_found", `Furniture "${args.furniture_id}" does not exist.`);
  const next = clonePlan(plan);
  const item = next.furniture.find((x) => x.id === f.id)!;
  item.x = snap(args.x, 5);
  item.y = snap(args.y, 5);
  if (args.rotation !== undefined) item.rotation = args.rotation;
  const d = derive(next);
  const violations = validateFurniture(d, new Set([f.id]));
  if (violations.length) return { ok: false, violations };
  return { ok: true, plan: next, summary: `Moved ${d.furniture.find((x) => x.id === f.id)!.label.toLowerCase()} ${f.id}.`, focus: [] };
}

export function renameRoom(plan: Plan, args: { room_id: string; name: string; room_type?: RoomType }): OpResult {
  const room = needRoom(plan, args.room_id);
  if (!isRoom(room)) return room;
  const name = args.name?.trim().slice(0, 40);
  if (!name) return fail("invalid_argument", "name must not be empty.");
  if (args.room_type && !ROOM_TYPES.includes(args.room_type)) return fail("invalid_argument", `room_type must be one of: ${ROOM_TYPES.join(", ")}.`);
  const next = clonePlan(plan);
  const r = next.rooms.find((x) => x.id === room.id)!;
  r.name = name;
  if (args.room_type) r.type = args.room_type;
  return commit(plan, next, `Renamed ${room.name} to ${name}${args.room_type ? ` (${ROOM_RULES[args.room_type].label.toLowerCase()})` : ""}.`, [room.id]);
}

export function moveWallManual(plan: Plan, wallId: string, offset: number): OpResult {
  const d = derive(plan);
  const wall = d.walls.find((w) => w.id === wallId);
  if (!wall || !wall.b) return fail("not_found", "Wall not found.");
  const g = rasterize(plan);
  const aIndex = g.ids.indexOf(wall.a);
  const sideA = sideOf(g, wall, aIndex);
  const toward = Math.sign(offset) === sideA ? wall.a : wall.b;
  return moveWall(plan, { wall_id: wallId, toward_room_id: toward, distance_cm: Math.abs(offset) });
}
