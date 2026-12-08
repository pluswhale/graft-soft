import { derive } from "../src/lib/plan/derive";
import { describePlan } from "../src/lib/plan/describe";
import { addOpening, mergeRooms, moveWall, placeFurniture, removeOpening, resizeRoom, splitRoom, type OpResult } from "../src/lib/plan/ops";
import { SAMPLE_PLAN } from "../src/lib/plan/sample";
import type { Plan } from "../src/lib/plan/types";
import { validate } from "../src/lib/plan/validate";

let failures = 0;
function check(name: string, cond: boolean, detail?: unknown) {
  console.log(`${cond ? "ok  " : "FAIL"} ${name}${!cond && detail ? ` → ${JSON.stringify(detail)}` : ""}`);
  if (!cond) failures++;
}
const must = (r: OpResult): Plan => {
  if (!r.ok) throw new Error(JSON.stringify(r.violations));
  return r.plan;
};
const area = (p: Plan, id: string) => derive(p).rooms.find((r) => r.id === id)?.area;

const sampleViolations = validate(SAMPLE_PLAN);
check("sample plan is valid", sampleViolations.length === 0, sampleViolations);
console.log(describePlan(SAMPLE_PLAN));

const merged = mergeRooms(SAMPLE_PLAN, { room_a: "living", room_b: "kitchen" });
check("merge kitchen + living", merged.ok, !merged.ok && merged.violations);
if (merged.ok) {
  const d = derive(merged.plan);
  check("merged room is kitchen_living", d.rooms.find((r) => r.id === "living")?.type === "kitchen_living");
  check("kitchen gone", !d.rooms.some((r) => r.id === "kitchen"));
  console.log("  merged area", area(merged.plan, "living"));
}

const wider = moveWall(SAMPLE_PLAN, { wall_id: "w-bedroom-hallway", toward_room_id: "hallway", distance_cm: 100 });
check("bedroom +100 into hallway", wider.ok, !wider.ok && wider.violations);
if (wider.ok) {
  const d = derive(wider.plan);
  const b = d.rooms.find((r) => r.id === "bedroom")!;
  check("bedroom width 460", b.bbox.x1 - b.bbox.x0 === 460, b.bbox);
  check("door d1 moved to x=460", wider.plan.openings.find((o) => o.id === "d1")?.x === 460);
  console.log("  bedroom", area(SAMPLE_PLAN, "bedroom"), "→", b.area, "hallway", area(SAMPLE_PLAN, "hallway"), "→", area(wider.plan, "hallway"));
}

const lb = mergeRooms(SAMPLE_PLAN, { room_a: "bathroom", room_b: "hallway" });
check("bathroom + hallway refused (load-bearing)", !lb.ok && lb.violations[0].code === "load_bearing", lb.ok ? null : lb.violations);

const lbMove = moveWall(SAMPLE_PLAN, { wall_id: "w-hallway-living", toward_room_id: "living", distance_cm: 50 });
check("moving spine refused", !lbMove.ok && lbMove.violations[0].code === "load_bearing");

const tooFar = moveWall(SAMPLE_PLAN, { wall_id: "w-bedroom-hallway", toward_room_id: "hallway", distance_cm: 160 });
check("hallway too narrow refused", !tooFar.ok, tooFar.ok ? null : tooFar.violations);
if (!tooFar.ok) console.log("  ", tooFar.violations.map((v) => v.message).join(" | "));

const bathBig = moveWall(SAMPLE_PLAN, { wall_id: "w-bathroom-bedroom", toward_room_id: "bedroom", distance_cm: 60 });
check("bathroom grows into bedroom by 60 (wardrobe in the way)", !bathBig.ok, bathBig.ok ? null : bathBig.violations);
if (!bathBig.ok) console.log("  ", bathBig.violations.map((v) => v.message).join(" | "));

const resize = resizeRoom(SAMPLE_PLAN, { room_id: "kitchen", side: "north", delta_cm: 50 });
check("kitchen +50 north", resize.ok, !resize.ok && resize.violations);

const resizeExt = resizeRoom(SAMPLE_PLAN, { room_id: "kitchen", side: "east", delta_cm: 60 });
check("kitchen east exterior refused", !resizeExt.ok);

const split = splitRoom(must(mergeRooms(SAMPLE_PLAN, { room_a: "living", room_b: "kitchen" })), { room_id: "living", orientation: "horizontal", ratio: 0.6, new_room_name: "Kitchen", new_room_type: "kitchen" });
const badSplit = splitRoom(SAMPLE_PLAN, { room_id: "living", orientation: "vertical", ratio: 0.55, new_room_name: "Study", new_room_type: "study" });
check("split living refused (too small)", !badSplit.ok);
check("split merged room back", split.ok, !split.ok && split.violations);
if (split.ok) console.log("  ", split.summary);

const door = addOpening(SAMPLE_PLAN, { wall_id: "w-bathroom-hallway", type: "door", width_cm: 80 });
check("door in load-bearing wall refused", !door.ok);

const unreachable = removeOpening(SAMPLE_PLAN, { opening_id: "d2" });
check("removing only bathroom door refused", !unreachable.ok, unreachable.ok ? null : unreachable.violations);

if (merged.ok) {
  let p = merged.plan;
  for (const t of ["sofa", "tv_unit", "coffee_table", "armchair", "armchair", "dining_set_4"]) {
    const r = placeFurniture(p, { room_id: "living", item_type: t });
    check(`place ${t}`, r.ok, !r.ok && r.violations);
    if (r.ok) {
      p = r.plan;
      const f = p.furniture.at(-1)!;
      console.log(`   ${t} at (${f.x}, ${f.y}) rot ${f.rotation}`);
    }
  }
  check("furnished plan valid", validate(p).length === 0, validate(p));
}

const chain = must(moveWall(must(mergeRooms(SAMPLE_PLAN, { room_a: "living", room_b: "kitchen" })), { wall_id: "w-bedroom-hallway", toward_room_id: "hallway", distance_cm: 100 }));
check("chain valid", validate(chain).length === 0);

if (failures) {
  console.log(`\n${failures} failed`);
  process.exit(1);
}
console.log("\nall passed");
