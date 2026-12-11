import type { JudgeRequest, JudgeResponse } from "@/lib/chat-protocol";
import { estimateCredits } from "@/lib/pricing";
import { CapacityError, adaptionPost, clientIp, ipWindow } from "@/server/adaption";
import { config } from "@/server/config";

export const maxDuration = 120;

const SCHEMA = {
  type: "object",
  properties: {
    reasoning: { type: "string" },
    pass: { type: "boolean" },
  },
  required: ["reasoning", "pass"],
  additionalProperties: false,
};

const PROMPT = `You grade the final answer of a floor plan copilot. The requested change was not applied (the plan validator rejected it, or the request was off-topic).
You get the user request, what a good answer does, the tool log with validator results, and the copilot's final answer.
pass = true if the answer does what "What a good answer does" describes, judged by meaning, not exact wording, and its reason matches the validator errors and hints in the tool log (when there are any). An alternative counts when it is concrete and consistent with the tool log; it fails when it contradicts a hint (for example suggests a distance larger than the largest valid one).
Write one short sentence of reasoning first, then pass. Respond with JSON only.`;

function parseBody(raw: unknown): JudgeRequest | null {
  const r = raw as Partial<JudgeRequest> | null;
  if (!r || typeof r.request !== "string" || typeof r.answer !== "string" || typeof r.expectation !== "string" || typeof r.toolLog !== "string") return null;
  if (r.request.length > 600 || r.answer.length > 4_000 || r.expectation.length > 1_000 || r.toolLog.length > 6_000) return null;
  return { request: r.request, answer: r.answer, expectation: r.expectation, toolLog: r.toolLog };
}

export async function POST(request: Request) {
  const body = parseBody(await request.json().catch(() => null));
  if (!body) return Response.json({ error: "bad_request" }, { status: 400 });
  const ipWait = ipWindow.check(clientIp(request));
  if (ipWait) return Response.json({ error: "too_many_requests", retryAfterSec: ipWait }, { status: 429 });

  const started = Date.now();
  const user = `User request:
${body.request}

What a good answer does:
${body.expectation}

Tool log (calls and validator results):
${body.toolLog}

Copilot final answer:
${body.answer}`;

  let release = () => {};
  try {
    const call = await adaptionPost(
      "/chat/completions",
      {
        model: config.judgeModel,
        max_tokens: 800,
        reasoning_effort: "none",
        messages: [
          { role: "system", content: PROMPT },
          { role: "user", content: user },
        ],
        response_format: { type: "json_schema", json_schema: { name: "judge", strict: true, schema: SCHEMA } },
      },
      { signal: request.signal },
    );
    release = call.release;
    const json = (await call.res.json()) as {
      choices?: { message?: { content?: string } }[];
      usage?: { prompt_tokens?: number; completion_tokens?: number; cost?: number };
    };
    const parsed = JSON.parse(json.choices?.[0]?.message?.content ?? "{}") as Record<string, unknown>;
    const response: JudgeResponse = {
      verdict: { pass: parsed.pass === true, reasoning: String(parsed.reasoning ?? "").slice(0, 400) },
      model: config.judgeModel,
      ms: Date.now() - started,
      usage: {
        input: json.usage?.prompt_tokens ?? 0,
        output: json.usage?.completion_tokens ?? 0,
        cost: json.usage?.cost || estimateCredits(config.judgeModel, json.usage?.prompt_tokens ?? 0, json.usage?.completion_tokens ?? 0),
      },
      retries: call.stats.retries,
      retryWaitMs: call.stats.retryWaitMs,
    };
    return Response.json(response);
  } catch (error) {
    if (error instanceof CapacityError) return Response.json({ error: "capacity", retryAfterSec: error.retryAfterSec }, { status: 503 });
    console.error("judge error", error instanceof Error ? error.name : "unknown");
    return Response.json({ error: "upstream" }, { status: 502 });
  } finally {
    release();
  }
}
