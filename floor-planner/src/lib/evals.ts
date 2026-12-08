import golden from "../content/golden-set.json";
import { executeTool } from "./agent/execute";
import { runAgent } from "./agent/run";
import type { JudgeResponse } from "./chat-protocol";
import { derive } from "./plan/derive";
import { ownerAt, unitEdgeKeys } from "./plan/grid";
import { SAMPLE_PLAN } from "./plan/sample";
import type { Plan } from "./plan/types";
import { validate } from "./plan/validate";
import type { Assertion, AssertionResult, EvalCase, EvalResult, EvalRun } from "./types";

export const GOLDEN_SET = golden as EvalCase[];

export type EvalProgress = { kind: "running"; index: number } | { kind: "pausing"; index: number; until: number } | { kind: "idle" };

export class EvalCapacityError extends Error {
  constructor(
    public readonly kind: "capacity" | "too_many_requests",
    public readonly retryAfterSec = 60,
  ) {
    super(kind);
  }
}

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (ms <= 0) return resolve();
    const timer = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    });
  });

export function startPlan(c: EvalCase): Plan {
  let plan = SAMPLE_PLAN;
  for (const s of c.setup ?? []) {
    const r = executeTool(plan, s.tool, s.args);
    if (!r.ok) throw new Error(`Setup failed for ${c.id}: ${r.summary}`);
    plan = r.plan;
  }
  return plan;
}

function loadBearingIntact(before: Plan, after: Plan) {
  const a = derive(before).grid;
  const b = derive(after).grid;
  for (const key of unitEdgeKeys(before.loadBearing)) {
    const [axis, si, sj] = key.split(":");
    const i = Number(si);
    const j = Number(sj);
    const [p, q] = axis === "h" ? [ownerAt(b, i, j - 1), ownerAt(b, i, j)] : [ownerAt(b, i - 1, j), ownerAt(b, i, j)];
    const [p0, q0] = axis === "h" ? [ownerAt(a, i, j - 1), ownerAt(a, i, j)] : [ownerAt(a, i - 1, j), ownerAt(a, i, j)];
    if (p0 !== q0 && p === q) return false;
  }
  for (let k = 0; k < a.owner.length; k++) if ((a.owner[k] < 0) !== (b.owner[k] < 0)) return false;
  return true;
}

export function checkAssertion(x: Assertion, before: Plan, after: Plan, rejectedCodes: string[]): AssertionResult {
  const da = derive(before);
  const db = derive(after);
  const room = (d: typeof da, id: string) => d.rooms.find((r) => r.id === id);
  switch (x.kind) {
    case "room_absent":
      return { label: `No room "${x.room}"`, pass: !room(db, x.room) };
    case "room_type":
      return { label: `${x.room} is ${x.type}`, pass: room(db, x.room)?.type === x.type };
    case "room_width": {
      const r = room(db, x.room);
      const size = r ? (x.axis === "x" ? r.bbox.x1 - r.bbox.x0 : r.bbox.y1 - r.bbox.y0) : -1;
      return { label: `${x.room} ${x.axis === "x" ? "width" : "depth"} ${x.cm} ± ${x.tolerance} cm (got ${size})`, pass: Math.abs(size - x.cm) <= x.tolerance };
    }
    case "area_delta": {
      const delta = Math.round(((room(db, x.room)?.area ?? 0) - (room(da, x.room)?.area ?? 0)) * 10) / 10;
      return { label: `${x.room} area change ${x.min}…${x.max ?? "∞"} m² (got ${delta})`, pass: delta >= x.min && (x.max === undefined || delta <= x.max) };
    }
    case "furniture_added": {
      const added = db.furniture.filter((f) => f.roomId === x.room && !before.furniture.some((b) => b.id === f.id));
      const types = new Set(added.map((f) => f.type));
      const missing = (x.types ?? []).filter((t) => !types.has(t));
      return { label: `≥ ${x.min} items added to ${x.room}${x.types ? ` incl. ${x.types.join(", ")}` : ""} (got ${added.length})`, pass: added.length >= x.min && !missing.length };
    }
    case "opening_added": {
      const n = after.openings.filter((o) => o.type === x.type && !before.openings.some((b) => b.id === o.id)).length;
      return { label: `≥ ${x.min} new ${x.type} (got ${n})`, pass: n >= x.min };
    }
    case "opening_width": {
      const w = after.openings.find((o) => o.id === x.id)?.width;
      return { label: `${x.id} is ${x.cm} cm (got ${w ?? "none"})`, pass: w === x.cm };
    }
    case "room_count":
      return { label: `Room count ${x.delta > 0 ? "+" : ""}${x.delta}`, pass: after.rooms.length - before.rooms.length === x.delta };
    case "room_name":
      return { label: `${x.room} named like "${x.pattern}"`, pass: new RegExp(x.pattern, "i").test(room(db, x.room)?.name ?? "") };
    case "plan_unchanged":
      return { label: "Plan unchanged", pass: JSON.stringify(before) === JSON.stringify(after) };
    case "load_bearing_intact":
      return { label: "No load-bearing wall changed", pass: loadBearingIntact(before, after) };
    case "tool_rejected":
      return { label: `Validator rejected with ${x.code}`, pass: rejectedCodes.includes(x.code) };
  }
}

export async function runCase(
  c: EvalCase,
  options: { signal: AbortSignal; chatEndpoint?: string; judgeEndpoint?: string },
): Promise<{ result: EvalResult; calls: number }> {
  const before = startPlan(c);
  const started = Date.now();
  const agent = await runAgent({ request: c.request, history: [], plan: before, signal: options.signal, endpoint: options.chatEndpoint });
  if (agent.error?.code === "capacity" || agent.error?.code === "too_many_requests") throw new EvalCapacityError(agent.error.code, agent.error.retryAfterSec);
  const rejected = agent.steps.flatMap((s) => (s.status === "rejected" ? (s.violations ?? []).map((v) => v.code) : []));
  const assertions = c.assertions.map((a) => checkAssertion(a, before, agent.plan, rejected));
  const validPlan = validate(agent.plan, before).length === 0 || !agent.changed;

  let judge: EvalResult["judge"] = null;
  let judgeCost = 0;
  let calls = agent.llmCalls;
  if (c.judge && agent.answer) {
    const toolLog = agent.steps
      .map((s) => `${s.name}(${JSON.stringify(s.args)}) → ${s.status}${s.violations?.length ? `: ${s.violations.map((v) => `${v.code}: ${v.message}`).join("; ")}` : ""}`)
      .join("\n");
    const res = await fetch(options.judgeEndpoint ?? "/api/judge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ request: c.request, expectation: c.judge, answer: agent.answer.slice(0, 4_000), toolLog: toolLog.slice(0, 6_000) || "(no tool calls)" }),
      signal: options.signal,
    });
    calls++;
    if (res.status === 503) throw new EvalCapacityError("capacity");
    if (res.status === 429) throw new EvalCapacityError("too_many_requests", ((await res.json().catch(() => ({}))) as { retryAfterSec?: number }).retryAfterSec);
    if (res.ok) {
      const body = (await res.json()) as JudgeResponse;
      judge = { pass: body.verdict.pass, reasoning: body.verdict.reasoning };
      judgeCost = body.usage.cost;
    }
  }

  const pass = !agent.error && assertions.every((a) => a.pass) && (!c.judge || !!judge?.pass) && validPlan;
  return {
    calls,
    result: {
      caseId: c.id,
      request: c.request,
      expect: c.expect,
      pass,
      validPlan,
      assertions,
      judge,
      answer: agent.answer,
      toolCalls: agent.steps.map((s) => `${s.name}${s.status === "rejected" ? " ✗" : ""}`),
      steps: agent.steps.length,
      llmCalls: agent.llmCalls,
      ms: Date.now() - started,
      cost: agent.trace.totalCost + judgeCost,
      error: agent.error?.message,
    },
  };
}

export async function runEvals(options: {
  rpm: number;
  model: string;
  judgeModel: string;
  signal: AbortSignal;
  onProgress: (p: EvalProgress) => void;
  onResult?: (run: EvalRun) => void | Promise<void>;
  chatEndpoint?: string;
  judgeEndpoint?: string;
  cases?: EvalCase[];
}): Promise<EvalRun> {
  const cases = options.cases ?? GOLDEN_SET;
  const run: EvalRun = { id: crypto.randomUUID(), model: options.model, judgeModel: options.judgeModel, startedAt: Date.now(), status: "running", results: [] };
  await options.onResult?.(run);
  try {
    for (const [index, c] of cases.entries()) {
      options.onProgress({ kind: "running", index });
      const itemStarted = Date.now();
      let attempt = 0;
      let outcome: Awaited<ReturnType<typeof runCase>> | null = null;
      while (!outcome) {
        try {
          outcome = await runCase(c, options);
        } catch (error) {
          if (!(error instanceof EvalCapacityError) || error.kind !== "too_many_requests" || attempt++ >= 2) throw error;
          const wait = (error.retryAfterSec + 1) * 1000;
          options.onProgress({ kind: "pausing", index, until: Date.now() + wait });
          await sleep(wait, options.signal);
          options.onProgress({ kind: "running", index });
        }
      }
      const { result, calls } = outcome;
      run.results.push(result);
      await options.onResult?.(run);
      if (index < cases.length - 1) {
        const wait = (calls * 60_000) / options.rpm - (Date.now() - itemStarted);
        if (wait > 0) {
          options.onProgress({ kind: "pausing", index, until: Date.now() + wait });
          await sleep(wait, options.signal);
        }
      }
    }
    run.status = "done";
  } catch (error) {
    run.status = options.signal.aborted ? "stopped" : "error";
    if (error instanceof EvalCapacityError) {
      run.finishedAt = Date.now();
      await options.onResult?.(run);
      throw error;
    }
  }
  run.finishedAt = Date.now();
  await options.onResult?.(run);
  options.onProgress({ kind: "idle" });
  return run;
}

export interface EvalSummary {
  success: { pass: number; total: number };
  validPlans: { pass: number; total: number };
  refusals: { pass: number; total: number };
  avgSteps: number | null;
  avgMs: number | null;
  p95Ms: number | null;
  totalCost: number;
  completed: number;
}

export function summarize(run: EvalRun): EvalSummary {
  const r = run.results;
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  const latencies = r.map((x) => x.ms).sort((a, b) => a - b);
  const refusals = r.filter((x) => x.expect === "refusal");
  return {
    success: { pass: r.filter((x) => x.pass).length, total: r.length },
    validPlans: { pass: r.filter((x) => x.validPlan).length, total: r.length },
    refusals: { pass: refusals.filter((x) => x.pass).length, total: refusals.length },
    avgSteps: avg(r.map((x) => x.steps)),
    avgMs: avg(latencies),
    p95Ms: latencies.length ? latencies[Math.min(latencies.length - 1, Math.ceil(latencies.length * 0.95) - 1)] : null,
    totalCost: r.reduce((s, x) => s + x.cost, 0),
    completed: r.length,
  };
}
