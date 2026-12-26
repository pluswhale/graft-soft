import "server-only";
import { LIMITS, type ChatRequest, type InputItem } from "@/lib/chat-protocol";

const isString = (v: unknown, max: number): v is string => typeof v === "string" && v.length <= max;

function validItem(item: unknown): item is InputItem {
  if (!item || typeof item !== "object") return false;
  const i = item as Record<string, unknown>;
  if (i.role === "user") return isString(i.content, LIMITS.userMessageChars) && i.content.trim().length > 0;
  if (i.role === "assistant") return isString(i.content, 8_000);
  if (i.type === "function_call") return isString(i.call_id, 200) && isString(i.name, 64) && isString(i.arguments, 4_000);
  if (i.type === "function_call_output") return isString(i.call_id, 200) && isString(i.output, LIMITS.toolOutputChars);
  return false;
}

export function parseChatRequest(raw: unknown): ChatRequest | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (r.role !== "customer" && r.role !== "agent") return null;
  if (!Array.isArray(r.input) || r.input.length === 0 || r.input.length > LIMITS.inputItems) return null;
  if (!r.input.every(validItem)) return null;
  return { input: r.input, role: r.role, codeExecution: r.codeExecution === true };
}
