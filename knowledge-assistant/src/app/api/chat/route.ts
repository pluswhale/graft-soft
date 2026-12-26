import type { ChatEvent, Usage } from "@/lib/chat-protocol";
import { LIMITS } from "@/lib/chat-protocol";
import { CapacityError, UpstreamError, adaptionPost, clientIp, ipWindow } from "@/server/adaption";
import { config } from "@/server/config";
import { ndjsonStream, readSse } from "@/server/ndjson";
import { systemPrompt, tools } from "@/server/prompts";
import { parseChatRequest } from "@/server/validate";

export const maxDuration = 120;

export async function POST(request: Request) {
  const text = await request.text();
  let body = null;
  try {
    body = text.length <= LIMITS.requestBytes ? parseChatRequest(JSON.parse(text)) : null;
  } catch {}

  return ndjsonStream<ChatEvent>(async (send) => {
    if (!body) return send({ type: "error", code: "bad_request", message: "The request is not valid." });
    if (!config.apiKey) return send({ type: "error", code: "upstream", message: "The demo is not configured." });
    const ipWait = ipWindow.check(clientIp(request));
    if (ipWait) return send({ type: "error", code: "too_many_requests", message: "Too many messages.", retryAfterSec: ipWait });

    const started = Date.now();
    let release = () => {};
    try {
      const call = await adaptionPost(
        "/responses",
        {
          model: config.chatModel,
          stream: true,
          reasoning: { effort: "none" },
          max_output_tokens: 1_500,
          input: [{ role: "system", content: systemPrompt(body.role, body.codeExecution) }, ...body.input],
          tools: body.codeExecution ? [...tools, { type: "code_execution" }] : tools,
        },
        {
          signal: request.signal,
          onRetry: ({ attempt, waitMs, reason }) => send({ type: "retry", attempt, waitMs, reason }),
        },
      );
      release = call.release;

      let usage: Usage = { input: 0, output: 0, cost: 0 };
      for await (const event of readSse(call.res.body!)) {
        const type = event.type as string;
        if (type === "response.output_text.delta") {
          send({ type: "text", delta: event.delta as string });
        } else if (type === "response.output_item.done") {
          const item = event.item as Record<string, unknown>;
          if (item.type === "function_call") {
            send({ type: "tool_call", callId: item.call_id as string, name: item.name as string, arguments: (item.arguments as string) || "{}" });
          } else if (item.type === "code_execution_call") {
            send({
              type: "code_execution",
              id: item.id as string,
              code: (item.code as string) ?? "",
              stdout: (item.stdout as string) ?? "",
              stderr: (item.stderr as string) ?? "",
              exitCode: (item.exit_code as number | undefined) ?? null,
            });
          }
        } else if (type === "response.completed" || type === "response.incomplete") {
          const u = (event.response as { usage?: { input_tokens?: number; output_tokens?: number; cost?: number } }).usage;
          usage = { input: u?.input_tokens ?? 0, output: u?.output_tokens ?? 0, cost: u?.cost ?? 0 };
        } else if (type === "error" || type === "response.failed") {
          send({ type: "error", code: "upstream", message: "The model could not finish this answer. Please try again." });
          return;
        }
      }
      send({
        type: "done",
        model: config.chatModel,
        ms: Date.now() - started,
        usage,
        retries: call.stats.retries,
        retryWaitMs: call.stats.retryWaitMs,
        queueMs: call.stats.queueMs,
      });
    } catch (error) {
      if (request.signal.aborted) return;
      if (error instanceof CapacityError) {
        send({ type: "error", code: "capacity", message: "Demo is at capacity, try again in a minute.", retryAfterSec: error.retryAfterSec });
      } else if (error instanceof UpstreamError) {
        console.error("chat upstream error", error.status);
        send({ type: "error", code: error.status === 400 ? "bad_request" : "upstream", message: "The model provider returned an error. Please try again." });
      } else {
        console.error("chat error", error instanceof Error ? error.name : "unknown");
        send({ type: "error", code: "upstream", message: "Something went wrong. Please try again." });
      }
    } finally {
      release();
    }
  });
}
