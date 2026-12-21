import { ROOM_RULES } from "./catalog";
import { derive, roomName, wallLength } from "./derive";
import type { Plan, Wall } from "./types";

const span = (w: Wall) => (w.axis === "v" ? `vertical at x=${w.line}, y ${w.start}–${w.end}` : `horizontal at y=${w.line}, x ${w.start}–${w.end}`);

function wallKind(w: Wall) {
  if (w.exterior) return "exterior, load-bearing";
  return w.loadBearing ? "load-bearing" : "partition";
}

export function describePlan(plan: Plan): string {
  const d = derive(plan);
  const lines: string[] = [];
  lines.push(`Plan "${plan.name}". Units: cm. x grows to the east, y grows to the south (north is at the top, y=0). Total net area ${d.totalArea} m².`);
  lines.push("");
  lines.push("Rooms (id | name | type | net area | bounding box | narrowest width):");
  for (const r of d.rooms) {
    lines.push(
      `- ${r.id} | ${r.name} | ${r.type} | ${r.area} m² (min ${ROOM_RULES[r.type].minArea}) | x ${r.bbox.x0}–${r.bbox.x1}, y ${r.bbox.y0}–${r.bbox.y1} (${r.bbox.x1 - r.bbox.x0}×${r.bbox.y1 - r.bbox.y0}) | ${r.minWidth} cm`,
    );
  }
  lines.push("");
  lines.push("Interior walls (id | between | kind | position | length):");
  for (const w of d.walls.filter((x) => !x.exterior)) {
    lines.push(`- ${w.id} | ${roomName(plan, w.a)} / ${roomName(plan, w.b)} | ${wallKind(w)} | ${span(w)} | ${wallLength(w)} cm`);
  }
  lines.push("");
  lines.push("Exterior walls (all load-bearing): " + d.walls.filter((x) => x.exterior).map((w) => `${w.id} (${wallLength(w)} cm)`).join(", "));
  lines.push("");
  lines.push("Openings (id | type | width | wall | connects):");
  for (const o of d.openings) {
    lines.push(`- ${o.id} | ${o.type} | ${o.width} cm | ${o.wallId ?? "?"} | ${o.rooms.map((id) => roomName(plan, id)).join(" ↔ ") || "-"}`);
  }
  lines.push("");
  lines.push("Furniture (id | item | room):");
  if (!d.furniture.length) lines.push("- none");
  for (const f of d.furniture) lines.push(`- ${f.id} | ${f.type} | ${roomName(plan, f.roomId)}`);
  return lines.join("\n");
}

export function describeRoom(plan: Plan, roomId: string): string | null {
  const d = derive(plan);
  const r = d.rooms.find((x) => x.id === roomId);
  if (!r) return null;
  const walls = d.walls.filter((w) => w.a === roomId || w.b === roomId);
  const lines = [
    `${r.name} (id ${r.id}, type ${r.type}): net area ${r.area} m², gross ${r.grossArea} m², bounding box x ${r.bbox.x0}–${r.bbox.x1}, y ${r.bbox.y0}–${r.bbox.y1}, narrowest width ${r.minWidth} cm.`,
    `Rules for this type: at least ${ROOM_RULES[r.type].minArea} m² and ${ROOM_RULES[r.type].minWidth} cm wide.`,
    "Walls:",
    ...walls.map((w) => {
      const other = w.a === roomId ? w.b : w.a;
      return `- ${w.id} | ${other ? `to ${roomName(plan, other)}` : "exterior"} | ${wallKind(w)} | ${span(w)} | ${wallLength(w)} cm`;
    }),
    "Openings:",
    ...d.openings.filter((o) => o.rooms.includes(roomId)).map((o) => `- ${o.id} | ${o.type} | ${o.width} cm | ${o.wallId}`),
    "Furniture:",
    ...d.furniture.filter((f) => f.roomId === roomId).map((f) => `- ${f.id} | ${f.type} | center (${Math.round(f.x)}, ${Math.round(f.y)})`),
  ];
  return lines.join("\n");
}
