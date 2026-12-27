import "server-only";
import { ASSISTANT_LIMITS, type AssistantMessage, type AssistantRequest } from "@/lib/assistant-protocol";
import { isLocale } from "@/lib/i18n";

function parseMessage(value: unknown): AssistantMessage | null {
  const message = value as Partial<AssistantMessage> | null;
  if (typeof message?.content !== "string") return null;
  const content = message.content.trim();
  if (!content) return null;
  if (message.role === "user") {
    return content.length <= ASSISTANT_LIMITS.questionChars ? { role: "user", content } : null;
  }
  if (message.role === "assistant") {
    return { role: "assistant", content: content.slice(0, ASSISTANT_LIMITS.answerChars) };
  }
  return null;
}

export function parseAssistantRequest(text: string): AssistantRequest | null {
  if (text.length > ASSISTANT_LIMITS.requestBytes) return null;
  let body: { locale?: unknown; messages?: unknown } | null;
  try {
    body = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof body?.locale !== "string" || !isLocale(body.locale)) return null;
  if (!Array.isArray(body.messages) || body.messages.length === 0) return null;

  const messages = body.messages.slice(-ASSISTANT_LIMITS.historyMessages).map(parseMessage);
  if (!messages.every((message) => message !== null)) return null;
  if (messages.at(-1)?.role !== "user") return null;
  return { locale: body.locale, messages };
}

export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host || !URL.canParse(origin)) return false;
  return new URL(origin).host === host;
}

export function visitorKey(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}
