import type { JudgeRequest, JudgeResponse } from "@/lib/chat-protocol";
import type { JudgeScores } from "@/lib/types";
import { CapacityError, adaptionPost, clientIp, ipWindow } from "@/server/adaption";
import { config } from "@/server/config";
import { estimateCredits } from "@/lib/pricing";
import { JUDGE_PROMPT } from "@/server/prompts";

export const maxDuration = 120;

const SCHEMA = {
  type: "object",
  properties: {
    faithfulness: { type: "integer", minimum: 1, maximum: 5 },
    correctness: { type: "integer", minimum: 1, maximum: 5 },
    refused: { type: "boolean" },
    reasoning: { type: "string" },
  },
  required: ["faithfulness", "correctness", "refused", "reasoning"],
  additionalProperties: false,
};

const clampScore = (n: unknown) => Math.min(5, Math.max(1, Math.round(Number(n) || 1)));

function parseBody(raw: unknown): JudgeRequest | null {
  const r = raw as Partial<JudgeRequest> | null;
  if (!r || typeof r.question !== "string" || typeof r.answer !== "string" || typeof r.referenceAnswer !== "string") return null;
  if (!Array.isArray(r.sources) || r.sources.length > 10 || !r.sources.every((s) => typeof s === "string")) return null;
  if (r.question.length > 1_000 || r.answer.length > 8_000 || r.referenceAnswer.length > 2_000) return null;
  return { question: r.question, answer: r.answer, referenceAnswer: r.referenceAnswer, sources: r.sources.map((s) => s.slice(0, 3_000)) };
}

export async function POST(request: Request) {
  const body = parseBody(await request.json().catch(() => null));
  if (!body) return Response.json({ error: "bad_request" }, { status: 400 });
  const ipWait = ipWindow.check(clientIp(request));
  if (ipWait) return Response.json({ error: "too_many_requests", retryAfterSec: ipWait }, { status: 429 });

  const started = Date.now();
  const user = `Question:
${body.question}

Sources the assistant retrieved:
${body.sources.length ? body.sources.map((s, i) => `[${i + 1}] ${s}`).join("\n\n") : "(none)"}

Reference answer:
${body.referenceAnswer}

Assistant answer:
${body.answer}`;

  let release = () => {};
  try {
    const call = await adaptionPost(
      "/chat/completions",
      {
        model: config.judgeModel,
        max_tokens: 1_500,
        messages: [
          { role: "system", content: JUDGE_PROMPT },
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
    const parsed = JSON.parse(json.choices?.[0]?.message?.content ?? "{}") as Partial<JudgeScores>;
    const response: JudgeResponse = {
      scores: {
        faithfulness: clampScore(parsed.faithfulness),
        correctness: clampScore(parsed.correctness),
        refused: parsed.refused === true,
        reasoning: String(parsed.reasoning ?? "").slice(0, 600),
      },
      model: config.judgeModel,
      ms: Date.now() - started,
      usage: {
        input: json.usage?.prompt_tokens ?? 0,
        output: json.usage?.completion_tokens ?? 0,
        cost:
          json.usage?.cost ||
          estimateCredits(config.judgeModel, json.usage?.prompt_tokens ?? 0, json.usage?.completion_tokens ?? 0),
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
