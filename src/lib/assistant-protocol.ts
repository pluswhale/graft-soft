import type { Locale } from "./i18n";

export type AssistantMessage = { role: "user" | "assistant"; content: string };

export type AssistantRequest = { locale: Locale; messages: AssistantMessage[] };

export type AssistantErrorCode = "bad_request" | "too_many_requests" | "capacity" | "upstream";

export type AssistantEvent =
  | { type: "text"; delta: string }
  | { type: "done" }
  | { type: "error"; code: AssistantErrorCode };

export const ASSISTANT_LIMITS = {
  questionChars: 600,
  answerChars: 4_000,
  historyMessages: 7,
  requestBytes: 60_000,
};
