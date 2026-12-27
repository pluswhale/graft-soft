import {
  ASSISTANT_LIMITS,
  type AssistantErrorCode,
  type AssistantEvent,
  type AssistantMessage,
} from "./assistant-protocol";
import type { Locale } from "./i18n";

export class AssistantError extends Error {
  constructor(readonly code: AssistantErrorCode) {
    super(code);
  }
}

export async function* streamAnswer(
  locale: Locale,
  messages: AssistantMessage[],
  signal: AbortSignal,
): AsyncGenerator<string> {
  const response = await fetch("/api/assistant", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ locale, messages: messages.slice(-ASSISTANT_LIMITS.historyMessages) }),
    signal,
  });
  if (!response.ok || !response.body) {
    const body: { code?: AssistantErrorCode } | null = await response.json().catch(() => null);
    throw new AssistantError(body?.code ?? "upstream");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let rest = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) throw new AssistantError("upstream");
    const lines = (rest + decoder.decode(value, { stream: true })).split("\n");
    rest = lines.pop() ?? "";
    for (const line of lines) {
      if (!line) continue;
      const event = JSON.parse(line) as AssistantEvent;
      if (event.type === "text") yield event.delta;
      else if (event.type === "error") throw new AssistantError(event.code);
      else return;
    }
  }
}
