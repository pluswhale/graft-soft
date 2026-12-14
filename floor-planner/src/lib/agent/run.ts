import type { ChatEvent, ErrorCode, InputItem, ToolChoice } from "../chat-protocol";
import { LIMITS } from "../chat-protocol";
import type { Plan } from "../plan/types";
import type { AgentStep, Trace, TraceStep } from "../types";
import { executeTool } from "./execute";

const MAX_ROUNDS = 6;

export type AgentStatus =
  | { kind: "thinking" }
  | { kind: "tool"; name: string }
  | { kind: "retrying"; waitMs: number; attempt: number; until: number };

export interface AgentCallbacks {
  onText?: (text: string) => void;
  onStatus?: (status: AgentStatus | null) => void;
  onSteps?: (steps: AgentStep[]) => void;
  onPlan?: (plan: Plan, focus: string[]) => void;
}

export interface AgentOptions {
  request: string;
  history: { role: "user" | "assistant"; content: string }[];
  plan: Plan;
  signal?: AbortSignal;
  callbacks?: AgentCallbacks;
  endpoint?: string;
  stepDelayMs?: number;
}

export interface AgentResult {
  answer: string;
  plan: Plan;
  changed: boolean;
  steps: AgentStep[];
  trace: Trace;
  llmCalls: number;
  error?: { code: ErrorCode | "network"; message: string; retryAfterSec?: number };
}

const newId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2));
const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function* readNdjson(res: Response): AsyncGenerator<ChatEvent> {
  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let nl: number;
    while ((nl = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (line) yield JSON.parse(line) as ChatEvent;
    }
  }
}

function safeJson(text: string): Record<string, unknown> {
  try {
    const v = JSON.parse(text);
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
}

export async function runAgent(options: AgentOptions): Promise<AgentResult> {
  const { request, signal, callbacks = {}, endpoint = "/api/chat", stepDelayMs = 0 } = options;
  const started = now();
  const trace: TraceStep[] = [];
  const steps: AgentStep[] = [];
  const input: InputItem[] = [
    ...options.history.slice(-10).map((m) => ({ role: m.role, content: m.content.slice(0, m.role === "user" ? LIMITS.userMessageChars : 1_500) })),
    { role: "user", content: request },
  ];
  let plan = options.plan;
  let changed = false;
  let answer = "";
  let llmCalls = 0;
  let error: AgentResult["error"];
  const emitSteps = () => callbacks.onSteps?.(steps.map((s) => ({ ...s })));
  let toolChoice: ToolChoice = "required";

  for (let round = 0; round < MAX_ROUNDS && !error; round++) {
    callbacks.onStatus?.({ kind: "thinking" });
    const callStarted = now();
    const pending: { callId: string; name: string; arguments: string }[] = [];
    let roundText = "";

    let res: Response;
    try {
      res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input, plan: options.plan, toolChoice }),
        signal,
      });
    } catch (e) {
      if (signal?.aborted) throw e;
      error = { code: "network", message: "Network error. Check your connection and try again." };
      break;
    }
    llmCalls++;

    for await (const event of readNdjson(res)) {
      switch (event.type) {
        case "retry":
          callbacks.onStatus?.({ kind: "retrying", waitMs: event.waitMs, attempt: event.attempt, until: Date.now() + event.waitMs });
          break;
        case "text":
          if (!roundText) callbacks.onStatus?.(null);
          roundText += event.delta;
          callbacks.onText?.(roundText);
          break;
        case "tool_call":
          pending.push(event);
          break;
        case "done":
          if (event.retries) {
            trace.push({
              id: newId(),
              kind: "rate_limit",
              label: `Rate limited · ${event.retries} ${event.retries === 1 ? "retry" : "retries"}`,
              output: { waitedMs: Math.round(event.retryWaitMs), note: "Waited for Retry-After, then retried." },
              ms: event.retryWaitMs,
              retries: event.retries,
            });
          }
          trace.push({
            id: newId(),
            kind: "llm",
            label: `LLM call ${round + 1} → ${pending.length ? pending.map((c) => c.name).join(", ") : "answer"}`,
            model: event.model,
            input: { items: input.length, toolChoice, queueMs: Math.round(event.queueMs) },
            output: pending.length ? pending.map((c) => ({ tool: c.name, arguments: safeJson(c.arguments) })) : roundText,
            ms: now() - callStarted,
            tokens: { input: event.usage.input, output: event.usage.output },
            cost: event.usage.cost,
            retries: event.retries,
            retryWaitMs: event.retryWaitMs,
          });
          break;
        case "error":
          error = { code: event.code, message: event.message, retryAfterSec: event.retryAfterSec };
          break;
      }
    }
    callbacks.onStatus?.(null);
    if (error) break;
    if (!pending.length) {
      answer = roundText.trim();
      break;
    }
    if (roundText.trim()) callbacks.onText?.("");

    for (const call of pending) {
      const args = safeJson(call.arguments);
      const step: AgentStep = { id: call.callId, name: call.name, args, status: "running", summary: "", changed: false, ms: 0 };
      steps.push(step);
      emitSteps();
      callbacks.onStatus?.({ kind: "tool", name: call.name });
      const t0 = now();
      const exec = executeTool(plan, call.name, args);
      step.ms = now() - t0;
      step.status = exec.ok ? "done" : "rejected";
      step.summary = exec.summary;
      step.violations = exec.violations;
      step.changed = exec.changed;
      if (exec.changed) {
        plan = exec.plan;
        changed = true;
        callbacks.onPlan?.(plan, exec.focus);
      }
      emitSteps();
      trace.push({ id: newId(), kind: "tool", label: call.name, input: args, output: exec.output, ms: step.ms, ok: exec.ok });
      if (call.name !== "describe_plan" && call.name !== "get_room") {
        trace.push({
          id: newId(),
          kind: "validator",
          label: exec.ok ? "Validator: passed" : `Validator: rejected (${exec.violations?.[0]?.code ?? "error"})`,
          output: exec.ok ? { checks: ["load-bearing walls", "room areas and widths", "openings", "doors reachable", "furniture clearance"] } : exec.violations,
          ms: 0,
          ok: exec.ok,
        });
      }
      input.push({ type: "function_call", call_id: call.callId, name: call.name, arguments: call.arguments.slice(0, 2_000) });
      input.push({ type: "function_call_output", call_id: call.callId, output: JSON.stringify(exec.output).slice(0, LIMITS.toolOutputChars) });
      if (stepDelayMs) await sleep(stepDelayMs);
    }
    toolChoice = steps.some((s) => s.status === "rejected") ? "none" : "auto";
    if (input.length > LIMITS.inputItems - 4) break;
  }
  callbacks.onStatus?.(null);

  if (!error && !answer) {
    answer = changed ? "Done. The plan is updated." : "";
    if (!answer) error = { code: "upstream", message: "The assistant did not return an answer. Please try again." };
  }
  if (answer) trace.push({ id: newId(), kind: "answer", label: "Final answer", output: answer, ms: 0 });

  const llm = trace.filter((s) => s.kind === "llm");
  return {
    answer,
    plan,
    changed,
    steps,
    llmCalls,
    error,
    trace: {
      id: newId(),
      request,
      steps: trace,
      totalMs: now() - started,
      totalTokens: { input: llm.reduce((s, x) => s + (x.tokens?.input ?? 0), 0), output: llm.reduce((s, x) => s + (x.tokens?.output ?? 0), 0) },
      totalCost: llm.reduce((s, x) => s + (x.cost ?? 0), 0),
      retries: llm.reduce((s, x) => s + (x.retries ?? 0), 0),
      createdAt: Date.now(),
    },
  };
}
