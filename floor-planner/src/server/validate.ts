import "server-only";
import { LIMITS, type ChatRequest, type InputItem } from "@/lib/chat-protocol";
import { ROOM_TYPES } from "@/lib/plan/catalog";
import type { Plan } from "@/lib/plan/types";

const isString = (v: unknown, max: number): v is string => typeof v === "string" && v.length <= max;
const isNum = (v: unknown, max = 5_000): v is number => typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= max;
const isPoint = (p: unknown) => Array.isArray(p) && p.length === 2 && isNum(p[0]) && isNum(p[1]);
const list = (v: unknown, max: number): v is Record<string, unknown>[] =>
  Array.isArray(v) && v.length <= max && v.every((x) => x && typeof x === "object");

function validItem(item: unknown): item is InputItem {
  if (!item || typeof item !== "object") return false;
  const i = item as Record<string, unknown>;
  if (i.role === "user") return isString(i.content, LIMITS.userMessageChars) && i.content.trim().length > 0;
  if (i.role === "assistant") return isString(i.content, 4_000);
  if (i.type === "function_call") return isString(i.call_id, 200) && isString(i.name, 64) && isString(i.arguments, 2_000);
  if (i.type === "function_call_output") return isString(i.call_id, 200) && isString(i.output, LIMITS.toolOutputChars);
  return false;
}

export function parsePlan(raw: unknown): Plan | null {
  if (!raw || typeof raw !== "object") return null;
  const p = raw as Record<string, unknown>;
  if (!isNum(p.width, 3_000) || !isNum(p.height, 3_000) || p.width % 10 || p.height % 10 || p.width <= 0 || p.height <= 0) return null;
  if (!isString(p.name, 80) || !isNum(p.seq, 1e6)) return null;
  if (!list(p.rooms, 24) || !list(p.openings, 60) || !list(p.furniture, 150) || !list(p.loadBearing, 60)) return null;
  const roomsOk = p.rooms.every(
    (r) =>
      isString(r.id, 40) &&
      isString(r.name, 40) &&
      (ROOM_TYPES as readonly string[]).includes(r.type as string) &&
      Array.isArray(r.polygon) &&
      r.polygon.length >= 4 &&
      r.polygon.length <= 80 &&
      r.polygon.every(isPoint),
  );
  const openingsOk = p.openings.every(
    (o) => isString(o.id, 30) && ["door", "window", "entrance"].includes(o.type as string) && (o.axis === "h" || o.axis === "v") && isNum(o.x) && isNum(o.y) && isNum(o.width, 400),
  );
  const furnitureOk = p.furniture.every((f) => isString(f.id, 30) && isString(f.type, 40) && isNum(f.x) && isNum(f.y) && [0, 90, 180, 270].includes(f.rotation as number));
  const lbOk = p.loadBearing.every((s) => isPoint(s.a) && isPoint(s.b));
  if (!roomsOk || !openingsOk || !furnitureOk || !lbOk) return null;
  return raw as Plan;
}

export function parseChatRequest(raw: unknown): ChatRequest | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (!Array.isArray(r.input) || r.input.length === 0 || r.input.length > LIMITS.inputItems) return null;
  if (!r.input.every(validItem)) return null;
  const plan = parsePlan(r.plan);
  if (!plan) return null;
  return { input: r.input, plan, toolChoice: r.toolChoice === "required" || r.toolChoice === "none" ? r.toolChoice : "auto" };
}
