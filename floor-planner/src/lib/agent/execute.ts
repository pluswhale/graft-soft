import { derive } from "../plan/derive";
import { describePlan, describeRoom } from "../plan/describe";
import {
  addOpening,
  mergeRooms,
  moveWall,
  placeFurniture,
  removeFurniture,
  removeOpening,
  renameRoom,
  resizeOpening,
  resizeRoom,
  splitRoom,
  type OpResult,
} from "../plan/ops";
import type { Plan, Violation } from "../plan/types";

export interface ToolExecution {
  plan: Plan;
  ok: boolean;
  changed: boolean;
  output: Record<string, unknown>;
  summary: string;
  violations?: Violation[];
  focus: string[];
}

type Args = Record<string, unknown>;

const OPS: Record<string, (plan: Plan, args: never) => OpResult> = {
  move_wall: moveWall,
  resize_room: resizeRoom,
  merge_rooms: mergeRooms,
  split_room: splitRoom,
  add_opening: addOpening,
  resize_opening: resizeOpening,
  remove_opening: removeOpening,
  place_furniture: placeFurniture,
  remove_furniture: removeFurniture,
  rename_room: renameRoom,
};

export function executeTool(plan: Plan, name: string, args: Args): ToolExecution {
  if (name === "describe_plan") {
    return { plan, ok: true, changed: false, output: { ok: true, plan: describePlan(plan) }, summary: "Read the plan", focus: [] };
  }
  if (name === "get_room") {
    const text = describeRoom(plan, String(args.room_id ?? ""));
    return text
      ? { plan, ok: true, changed: false, output: { ok: true, room: text }, summary: `Read ${String(args.room_id)}`, focus: [String(args.room_id)] }
      : {
          plan,
          ok: false,
          changed: false,
          output: { ok: false, errors: [{ code: "not_found", message: `Room "${String(args.room_id)}" does not exist.` }] },
          summary: "Room not found",
          violations: [{ code: "not_found", message: `Room "${String(args.room_id)}" does not exist.` }],
          focus: [],
        };
  }
  const op = OPS[name];
  if (!op) {
    const v: Violation = { code: "invalid_argument", message: `Unknown tool ${name}.` };
    return { plan, ok: false, changed: false, output: { ok: false, errors: [v] }, summary: v.message, violations: [v], focus: [] };
  }
  let result: OpResult;
  try {
    result = op(plan, args as never);
  } catch {
    result = { ok: false, violations: [{ code: "invalid_argument", message: "The arguments are not valid for this tool." }] };
  }
  if (!result.ok) {
    return {
      plan,
      ok: false,
      changed: false,
      output: { ok: false, errors: result.violations.slice(0, 4), note: "The plan was not changed." },
      summary: result.violations[0]?.message ?? "Rejected",
      violations: result.violations,
      focus: [],
    };
  }
  const before = derive(plan).rooms;
  const after = derive(result.plan).rooms;
  const rooms = after
    .filter((r) => {
      const b = before.find((x) => x.id === r.id);
      return !b || b.area !== r.area || b.name !== r.name || b.type !== r.type;
    })
    .map((r) => ({ id: r.id, name: r.name, type: r.type, area_m2: r.area, was_m2: before.find((x) => x.id === r.id)?.area ?? null }));
  const removed = before.filter((r) => !after.some((x) => x.id === r.id)).map((r) => r.id);
  return {
    plan: result.plan,
    ok: true,
    changed: true,
    output: { ok: true, result: result.summary, changed_rooms: rooms, ...(removed.length ? { removed_rooms: removed } : {}) },
    summary: result.summary,
    focus: result.focus,
  };
}
