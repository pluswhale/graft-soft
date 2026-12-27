import "server-only";
import type { AssistantMessage } from "@/lib/assistant-protocol";
import { config } from "./config";

export class UpstreamError extends Error {
  constructor(readonly status: number) {
    super(`Adaption responded with ${status}`);
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function retryDelayMs(response: Response): number {
  const seconds = Number(response.headers.get("retry-after"));
  if (Number.isFinite(seconds) && seconds > 0) return seconds * 1000;
  const reset = Number(response.headers.get("x-ratelimit-reset"));
  if (response.status === 429 && Number.isFinite(reset) && reset > 0) return Math.max(500, reset * 1000 - Date.now());
  return 800;
}

export async function openAnswerStream(
  instructions: string,
  messages: AssistantMessage[],
  signal: AbortSignal,
): Promise<ReadableStream<Uint8Array>> {
  const body = JSON.stringify({
    model: config.model,
    stream: true,
    store: false,
    temperature: 0.2,
    reasoning: { effort: "none" },
    max_output_tokens: config.maxOutputTokens,
    input: [{ role: "system", content: instructions }, ...messages],
  });

  const request = () =>
    fetch(`${config.baseUrl}/responses`, {
      method: "POST",
      headers: { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json" },
      body,
      signal,
    });

  for (let attempt = 0; ; attempt++) {
    const response = await request().catch((error: unknown) => {
      if (signal.aborted || attempt > 0) throw error;
      return null;
    });
    if (!response) continue;
    if (response.ok && response.body) return response.body;

    await response.body?.cancel();
    const delay = retryDelayMs(response);
    const retryable = response.status === 429 || response.status >= 500;
    if (!retryable || attempt > 0 || delay > config.maxRetryWaitMs) throw new UpstreamError(response.status);
    await sleep(delay);
  }
}
