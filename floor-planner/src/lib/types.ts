import type { Plan, Violation } from "./plan/types";

export interface AgentStep {
  id: string;
  name: string;
  args: Record<string, unknown>;
  status: "running" | "done" | "rejected";
  summary: string;
  violations?: Violation[];
  changed: boolean;
  ms: number;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  steps: AgentStep[];
  traceId?: string;
  snapshotId?: number;
  areas?: { id: string; name: string; before: number | null; after: number | null }[];
  status: "streaming" | "done" | "error";
  error?: string;
  createdAt: number;
}

export type TraceStepKind = "llm" | "tool" | "validator" | "answer" | "rate_limit";

export interface TraceStep {
  id: string;
  kind: TraceStepKind;
  label: string;
  input?: unknown;
  output?: unknown;
  ms: number;
  ok?: boolean;
  tokens?: { input: number; output: number };
  cost?: number;
  retries?: number;
  retryWaitMs?: number;
  model?: string;
}

export interface Trace {
  id: string;
  request: string;
  steps: TraceStep[];
  totalMs: number;
  totalTokens: { input: number; output: number };
  totalCost: number;
  retries: number;
  createdAt: number;
}

export interface Snapshot {
  id?: number;
  plan: Plan;
  label: string;
  source: "sample" | "agent" | "manual";
  createdAt: number;
}

export interface EvalCase {
  id: string;
  request: string;
  setup?: { tool: string; args: Record<string, unknown> }[];
  expect: "change" | "refusal";
  assertions: Assertion[];
  judge?: string;
}

export type Assertion =
  | { kind: "room_absent"; room: string }
  | { kind: "room_type"; room: string; type: string }
  | { kind: "room_width"; room: string; axis: "x" | "y"; cm: number; tolerance: number }
  | { kind: "area_delta"; room: string; min: number; max?: number }
  | { kind: "furniture_added"; room: string; min: number; types?: string[] }
  | { kind: "opening_added"; type: "door" | "window"; min: number }
  | { kind: "opening_width"; id: string; cm: number }
  | { kind: "room_count"; delta: number }
  | { kind: "room_name"; room: string; pattern: string }
  | { kind: "plan_unchanged" }
  | { kind: "load_bearing_intact" }
  | { kind: "tool_rejected"; code: string };

export interface AssertionResult {
  label: string;
  pass: boolean;
}

export interface EvalResult {
  caseId: string;
  request: string;
  expect: EvalCase["expect"];
  pass: boolean;
  validPlan: boolean;
  assertions: AssertionResult[];
  judge: { pass: boolean; reasoning: string } | null;
  answer: string;
  toolCalls: string[];
  steps: number;
  llmCalls: number;
  ms: number;
  cost: number;
  error?: string;
}

export interface EvalRun {
  id: string;
  model: string;
  judgeModel: string;
  startedAt: number;
  finishedAt?: number;
  status: "running" | "done" | "stopped" | "error";
  results: EvalResult[];
  reference?: boolean;
}
