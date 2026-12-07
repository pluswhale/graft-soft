import type { JudgeScores, Role } from "./types";

export type InputItem =
  | { role: "user" | "assistant"; content: string }
  | { type: "function_call"; call_id: string; name: string; arguments: string }
  | { type: "function_call_output"; call_id: string; output: string };

export interface ChatRequest {
  input: InputItem[];
  role: Role;
  codeExecution: boolean;
}

export interface Usage {
  input: number;
  output: number;
  cost: number;
}

export type ChatEvent =
  | { type: "retry"; attempt: number; waitMs: number; reason: string }
  | { type: "text"; delta: string }
  | { type: "tool_call"; callId: string; name: string; arguments: string }
  | { type: "code_execution"; id: string; code: string; stdout: string; stderr: string; exitCode: number | null }
  | { type: "done"; model: string; ms: number; usage: Usage; retries: number; retryWaitMs: number; queueMs: number }
  | { type: "error"; code: ErrorCode; message: string; retryAfterSec?: number };

export type ErrorCode = "capacity" | "too_many_requests" | "bad_request" | "upstream";

export interface JudgeRequest {
  question: string;
  referenceAnswer: string;
  answer: string;
  sources: string[];
}

export interface JudgeResponse {
  scores: JudgeScores;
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
  webSearch: boolean;
  codeExecution: boolean;
}

export const LIMITS = {
  userMessageChars: 1_000,
  inputItems: 40,
  toolOutputChars: 12_000,
  requestBytes: 80_000,
};
