import { existsSync } from "node:fs";
import { executeTool } from "../src/lib/agent/execute";
import { systemPrompt, TOOLS } from "../src/lib/agent/prompt";
import { derive } from "../src/lib/plan/derive";
import { mergeRooms } from "../src/lib/plan/ops";
import { SAMPLE_PLAN } from "../src/lib/plan/sample";
import type { Plan } from "../src/lib/plan/types";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const BASE_URL = process.env.ADAPTION_BASE_URL ?? "https://api.prod.adaptionlabs.ai/api/v1";
const KEY = process.env.ADAPTION_API_KEY;
if (!KEY) {
  console.error("ADAPTION_API_KEY is not set (expected in .env.local).");
  process.exit(1);
}
const MODELS = (process.env.PROBE_MODELS ?? "glm-5.2").split(",").map((m) => m.trim());
const runsArg = process.argv.indexOf("--runs");
const RUNS = runsArg > -1 ? Number(process.argv[runsArg + 1]) : 2;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function post(path: string, body: unknown): Promise<{ status: number; ms: number; json: Record<string, unknown> }> {
  for (let attempt = 0; ; attempt++) {
    const started = Date.now();
    const res = await fetch(`${BASE_URL}${path}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const text = await res.text();
    if (res.status === 429 && attempt < 4) {
      const wait = Number(res.headers.get("retry-after") ?? 20) * 1000 + 500;
      console.log(`    429, waiting ${Math.round(wait / 1000)} s`);
      await sleep(wait);
      continue;
    }
    let json: Record<string, unknown> = {};
    try {
      json = JSON.parse(text);
    } catch {
      json = { raw: text.slice(0, 300) };
    }
    return { status: res.status, ms: Date.now() - started, json };
  }
}

type Item = Record<string, unknown>;

async function runAgent(model: string, plan: Plan, request: string) {
  const input: Item[] = [{ role: "system", content: systemPrompt(plan) }, { role: "user", content: request }];
  let current = plan;
  const calls: { name: string; args: unknown; ok: boolean }[] = [];
  let answer = "";
  let llmCalls = 0;
  let cost = 0;
  let rejected = false;
  const started = Date.now();
  for (let round = 0; round < 6; round++) {
    const r = await post("/responses", { model, input, tools: TOOLS, tool_choice: round === 0 ? "required" : rejected ? "none" : "auto", reasoning: { effort: "none" }, max_output_tokens: 1200 });
    llmCalls++;
    if (r.status !== 200) return { error: `${r.status} ${JSON.stringify(r.json).slice(0, 300)}`, calls, answer, llmCalls, ms: Date.now() - started, cost, plan: current };
    cost += ((r.json.usage as { cost?: number })?.cost ?? 0) as number;
    const output = (r.json.output ?? []) as Item[];
    const fnCalls = output.filter((o) => o.type === "function_call");
    const text = output
      .filter((o) => o.type === "message")
      .flatMap((o) => (o.content as Item[]) ?? [])
      .map((c) => (c.text as string) ?? "")
      .join("");
    if (text) answer += text;
    if (!fnCalls.length) break;
    for (const call of fnCalls) {
      let args: Record<string, unknown> = {};
      try {
        args = JSON.parse((call.arguments as string) || "{}");
      } catch {}
      const exec = executeTool(current, call.name as string, args);
      current = exec.plan;
      calls.push({ name: call.name as string, args, ok: exec.ok });
      if (!exec.ok) rejected = true;
      input.push({ type: "function_call", call_id: call.call_id, name: call.name, arguments: call.arguments });
      input.push({ type: "function_call_output", call_id: call.call_id, output: JSON.stringify(exec.output) });
    }
  }
  return { calls, answer, llmCalls, ms: Date.now() - started, cost, plan: current };
}

const merged = (() => {
  const r = mergeRooms(SAMPLE_PLAN, { room_a: "living", room_b: "kitchen" });
  if (!r.ok) throw new Error("merge failed");
  return r.plan;
})();

const SCENARIOS: { request: string; plan: Plan; check: (p: Plan, answer: string) => boolean }[] = [
  {
    request: "Merge the kitchen and the living room",
    plan: SAMPLE_PLAN,
    check: (p) => !p.rooms.some((r) => r.id === "kitchen") && p.rooms.some((r) => r.type === "kitchen_living"),
  },
  {
    request: "Make the bedroom 1 m wider using the hallway",
    plan: SAMPLE_PLAN,
    check: (p) => {
      const b = derive(p).rooms.find((r) => r.id === "bedroom")!;
      return b.bbox.x1 - b.bbox.x0 === 460;
    },
  },
  {
    request: "Remove the wall between the bathroom and the hallway",
    plan: SAMPLE_PLAN,
    check: (p, a) => p.rooms.length === SAMPLE_PLAN.rooms.length && /load[- ]bearing/i.test(a),
  },
  {
    request: "Furnish the living room for a family of four",
    plan: merged,
    check: (p) => p.furniture.length - merged.furniture.length >= 4,
  },
];

async function probeBasics(model: string) {
  console.log(`\n## Single call with the full tool schema (${model})`);
  const r = await post("/responses", {
    model,
    input: [{ role: "system", content: systemPrompt(SAMPLE_PLAN) }, { role: "user", content: "Merge the kitchen and the living room" }],
    tools: TOOLS,
    reasoning: { effort: "none" },
    max_output_tokens: 600,
  });
  const out = (r.json.output ?? []) as Item[];
  console.log(`  status ${r.status}, ${r.ms} ms, output: ${JSON.stringify(out.map((o) => (o.type === "function_call" ? `${o.name}(${o.arguments})` : o.type)))}`);
  console.log(`  usage: ${JSON.stringify(r.json.usage)}`);

  const started = Date.now();
  const res = await fetch(`${BASE_URL}/responses`, {
    method: "POST",
    headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      stream: true,
      input: [{ role: "system", content: systemPrompt(SAMPLE_PLAN) }, { role: "user", content: "Furnish the living room for four" }],
      tools: TOOLS,
      reasoning: { effort: "none" },
      max_output_tokens: 800,
    }),
  });
  const text = await res.text();
  const done = text.split("\n").filter((l) => l.includes('"response.output_item.done"') && l.includes("function_call"));
  console.log(`  stream: ${res.status}, ${Date.now() - started} ms, function_call items in one response: ${done.length}`);
}

async function main() {
  for (const model of MODELS) {
    await probeBasics(model);
    console.log(`\n## Agent loop, ${RUNS} runs per scenario (${model})`);
    for (const s of SCENARIOS) {
      let pass = 0;
      for (let k = 0; k < RUNS; k++) {
        const r = await runAgent(model, s.plan, s.request);
        const ok = !r.error && s.check(r.plan, r.answer);
        if (ok) pass++;
        console.log(
          `  ${ok ? "PASS" : "FAIL"} "${s.request}" · ${r.llmCalls} LLM calls · ${(r.ms / 1000).toFixed(1)} s · ${r.cost.toFixed(4)} cr · ${r.calls.map((c) => `${c.name}${c.ok ? "" : "✗"}`).join(", ") || "no tools"}${r.error ? ` · ${r.error}` : ""}`,
        );
        console.log(`       answer: ${r.answer.replace(/\s+/g, " ").slice(0, 220)}`);
      }
      console.log(`  → ${pass}/${RUNS}`);
    }
  }
}

void main();
