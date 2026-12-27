import type { AssistantErrorCode, AssistantEvent } from "@/lib/assistant-protocol";
import { openAnswerStream, UpstreamError } from "@/server/assistant/adaption";
import { assistantEnabled, config } from "@/server/assistant/config";
import { getKnowledge } from "@/server/assistant/knowledge";
import { SlidingWindow } from "@/server/assistant/limiter";
import { buildInstructions } from "@/server/assistant/prompt";
import { ndjsonResponse, readSse } from "@/server/assistant/stream";
import { isSameOrigin, parseAssistantRequest, visitorKey } from "@/server/assistant/validate";

export const maxDuration = 60;

const visitors = new SlidingWindow([
  { windowMs: 60_000, max: config.visitorPerMinute },
  { windowMs: 3_600_000, max: config.visitorPerHour },
]);
const total = new SlidingWindow([{ windowMs: 60_000, max: config.requestsPerMinute }]);

function fail(status: number, code: AssistantErrorCode, retryAfterSec?: number) {
  return Response.json(
    { code },
    { status, headers: retryAfterSec ? { "Retry-After": String(retryAfterSec) } : undefined },
  );
}

async function* toEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<AssistantEvent> {
  try {
    for await (const event of readSse(body)) {
      if (event.type === "response.output_text.delta") {
        yield { type: "text", delta: String(event.delta) };
      } else if (event.type === "response.completed" || event.type === "response.incomplete") {
        yield { type: "done" };
        return;
      } else if (event.type === "error" || event.type === "response.failed") {
        break;
      }
    }
  } catch (error) {
    console.error("assistant stream", error instanceof Error ? error.name : "unknown");
  }
  yield { type: "error", code: "upstream" };
}

export async function POST(request: Request) {
  if (!assistantEnabled) return fail(503, "upstream");
  if (!isSameOrigin(request)) return fail(403, "bad_request");
  const body = parseAssistantRequest(await request.text());
  if (!body) return fail(400, "bad_request");

  const visitorWait = visitors.take(visitorKey(request));
  if (visitorWait) return fail(429, "too_many_requests", visitorWait);
  const totalWait = total.take("all");
  if (totalWait) return fail(503, "capacity", totalWait);

  const abort = new AbortController();
  const signal = AbortSignal.any([request.signal, abort.signal, AbortSignal.timeout(config.timeoutMs)]);
  try {
    const instructions = buildInstructions(body.locale, await getKnowledge(body.locale));
    const stream = await openAnswerStream(instructions, body.messages, signal);
    return ndjsonResponse(toEvents(stream), () => abort.abort());
  } catch (error) {
    if (request.signal.aborted) return new Response(null, { status: 499 });
    const status = error instanceof UpstreamError ? error.status : 0;
    console.error("assistant upstream", status || (error instanceof Error ? error.name : "unknown"));
    return status === 429 ? fail(503, "capacity") : fail(502, "upstream");
  }
}
