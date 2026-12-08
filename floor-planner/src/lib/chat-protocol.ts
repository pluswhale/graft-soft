import type { Plan } from "./plan/types";

export type InputItem =
  | { role: "user" | "assistant"; content: string }
  | { type: "function_call"; call_id: string; name: string; arguments: string }
  | { type: "function_call_output"; call_id: string; output: string };

export interface ChatRequest {
  input: InputItem[];
  plan: Plan;
  toolChoice: ToolChoice;
}

export type ToolChoice = "required" | "auto" | "none";

export interface Usage {
  input: number;
  output: number;
  cost: number;
}

export type ChatEvent =
  | { type: "retry"; attempt: number; waitMs: number; reason: string }
  | { type: "text"; delta: string }
  | { type: "tool_call"; callId: string; name: string; arguments: string }
  | { type: "done"; model: string; ms: number; usage: Usage; retries: number; retryWaitMs: number; queueMs: number }
  | { type: "error"; code: ErrorCode; message: string; retryAfterSec?: number };

export type ErrorCode = "capacity" | "too_many_requests" | "bad_request" | "upstream";

export interface JudgeRequest {
  request: string;
  expectation: string;
  answer: string;
  toolLog: string;
}

export interface JudgeVerdict {
  pass: boolean;
  reasoning: string;
}

export interface JudgeResponse {
  verdict: JudgeVerdict;
  model: string;
  ms: number;
  usage: Usage;
  retries: number;
  retryWaitMs: number;
}

export interface AppConfig {
  chatModel: string;
  judgeModel: string;
  rpm: number;
  ipLimit: number;
}

export const LIMITS = {
  userMessageChars: 600,
  inputItems: 60,
  toolOutputChars: 6_000,
  requestBytes: 120_000,
};
