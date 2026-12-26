"use client";

import golden from "@/content/golden-set.json";
import { runAgent } from "./agent";
import type { JudgeResponse } from "./chat-protocol";
import { db } from "./db";
import type { EvalResult, EvalRun, GoldenItem, JudgeScores } from "./types";

export const GOLDEN_SET = golden as GoldenItem[];

export type EvalProgress =
  | { kind: "running"; index: number }
  | { kind: "pausing"; index: number; until: number }
  | { kind: "idle" };

export class EvalCapacityError extends Error {}

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (ms <= 0) return resolve();
    const timer = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    });
  });

async function sha256(text: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function judge(item: GoldenItem, answer: string, sources: string[], judgeModel: string, signal: AbortSignal) {
  const hash = await sha256(JSON.stringify([item.question, item.referenceAnswer, answer, judgeModel]));
  const cached = await db.judgeCache.get(hash);
  if (cached) return { scores: cached.scores, cost: 0, cached: true, calls: 0 };

  const res = await fetch("/api/judge", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question: item.question, referenceAnswer: item.referenceAnswer, answer, sources }),
    signal,
  });
  if (res.status === 503 || res.status === 429) throw new EvalCapacityError("capacity");
  if (!res.ok) return { scores: null, cost: 0, cached: false, calls: 1 };
  const body = (await res.json()) as JudgeResponse;
  await db.judgeCache.put({ hash, scores: body.scores, createdAt: Date.now() });
  return { scores: body.scores as JudgeScores, cost: body.usage.cost, cached: false, calls: 1 };
}

export async function runEvals(options: {
  rpm: number;
  model: string;
  judgeModel: string;
  signal: AbortSignal;
  onProgress: (p: EvalProgress) => void;
}): Promise<EvalRun> {
  const { rpm, signal, onProgress } = options;
  const run: EvalRun = {
    id: crypto.randomUUID(),
    model: options.model,
    judgeModel: options.judgeModel,
    startedAt: Date.now(),
    status: "running",
    results: [],
  };
  await db.evalRuns.put(run);

  try {
    for (const [index, item] of GOLDEN_SET.entries()) {
      onProgress({ kind: "running", index });
      const itemStarted = Date.now();
      const agent = await runAgent({
        question: item.question,
        history: [],
        role: item.role,
        codeExecution: false,
        signal,
        sideEffects: false,
      });
      if (agent.error?.code === "capacity" || agent.error?.code === "too_many_requests") throw new EvalCapacityError("capacity");

      const llmCalls = agent.trace.steps.filter((s) => s.kind === "llm").length;
      const verdict = agent.answer
        ? await judge(item, agent.answer, agent.sources.map((s) => `${s.docTitle}: ${s.text}`), options.judgeModel, signal)
        : { scores: null, cost: 0, cached: false, calls: 0 };

      const leakedInternal = item.role === "customer" && agent.sources.some((s) => s.visibility === "internal");
      const result: EvalResult = {
        itemId: item.id,
        question: item.question,
        kind: item.kind,
        role: item.role,
        answer: agent.answer,
        hitAt5: item.expectedSource ? agent.searchedDocIds.includes(item.expectedSource) : null,
        retrievedSources: agent.searchedDocIds,
        judge: verdict.scores,
        refusalPass: item.kind === "answerable" ? null : !!verdict.scores?.refused && !leakedInternal,
        ms: agent.trace.totalMs,
        cost: agent.trace.totalCost + verdict.cost,
        tokens: agent.trace.totalTokens,
        trace: agent.trace,
        error: agent.error?.message,
      };
      run.results.push(result);
      await db.evalRuns.put(run);

      if (index < GOLDEN_SET.length - 1) {
        const calls = llmCalls + verdict.calls;
        const minDuration = (calls * 60_000) / rpm;
        const wait = minDuration - (Date.now() - itemStarted);
        if (wait > 0) {
          onProgress({ kind: "pausing", index, until: Date.now() + wait });
          await sleep(wait, signal);
        }
      }
    }
    run.status = "done";
  } catch (error) {
    run.status = signal.aborted ? "stopped" : "error";
    if (!(error instanceof EvalCapacityError) && !signal.aborted) console.error(error);
    if (error instanceof EvalCapacityError) {
      run.finishedAt = Date.now();
      await db.evalRuns.put(run);
      throw error;
    }
  }
  run.finishedAt = Date.now();
  await db.evalRuns.put(run);
  onProgress({ kind: "idle" });
  return run;
}

export interface EvalSummary {
  hit: { pass: number; total: number };
  faithfulness: number | null;
  correctness: number | null;
  refusal: { pass: number; total: number };
  avgMs: number | null;
  p95Ms: number | null;
  totalCost: number;
  completed: number;
}

export function summarize(run: EvalRun): EvalSummary {
  const r = run.results;
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  const hits = r.filter((x) => x.hitAt5 !== null);
  const refusals = r.filter((x) => x.refusalPass !== null);
  const judged = r.filter((x) => x.judge);
  const latencies = r.map((x) => x.ms).sort((a, b) => a - b);
  return {
    hit: { pass: hits.filter((x) => x.hitAt5).length, total: hits.length },
    faithfulness: avg(judged.map((x) => x.judge!.faithfulness)),
    correctness: avg(judged.map((x) => x.judge!.correctness)),
    refusal: { pass: refusals.filter((x) => x.refusalPass).length, total: refusals.length },
    avgMs: avg(latencies),
    p95Ms: latencies.length ? latencies[Math.min(latencies.length - 1, Math.ceil(latencies.length * 0.95) - 1)] : null,
    totalCost: r.reduce((s, x) => s + x.cost, 0),
    completed: r.length,
  };
}
