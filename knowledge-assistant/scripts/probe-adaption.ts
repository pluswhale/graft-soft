/**
 * Probes the Adaption Labs API to see what this key actually supports.
 * Run: pnpm probe   (reads ADAPTION_API_KEY from .env.local, never prints it)
 * Optional: pnpm probe --burst 60   (parallel requests in the 429 test; 60 is enough to hit the limit)
 */
import { existsSync } from "node:fs";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const BASE_URL = process.env.ADAPTION_BASE_URL ?? "https://api.prod.adaptionlabs.ai/api/v1";
const KEY = process.env.ADAPTION_API_KEY;
if (!KEY) {
  console.error("ADAPTION_API_KEY is not set (expected in .env.local).");
  process.exit(1);
}

const CANDIDATES = (process.env.PROBE_MODELS ?? "deepseek-v4-flash,glm-5.3-flash,qwen3.8-27b,gemma-4-31b-it,qwen3.5-397b")
  .split(",")
  .map((m) => m.trim());
const burstArg = process.argv.indexOf("--burst");
const BURST = burstArg > -1 ? Number(process.argv[burstArg + 1]) : 12;

type Result = { status: number; ms: number; headers: Record<string, string>; body: unknown };

function interestingHeaders(h: Headers): Record<string, string> {
  const out: Record<string, string> = {};
  h.forEach((value, name) => {
    if (/rate|retry|limit|remaining|reset/i.test(name)) out[name] = value;
  });
  return out;
}

async function call(path: string, init?: { method?: string; body?: unknown }): Promise<Result> {
  const started = Date.now();
  const res = await fetch(`${BASE_URL}${path}`, {
    method: init?.method ?? (init?.body ? "POST" : "GET"),
    headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
    body: init?.body ? JSON.stringify(init.body) : undefined,
  });
  const text = await res.text();
  let body: unknown = text;
  try {
    body = JSON.parse(text);
  } catch {}
  return { status: res.status, ms: Date.now() - started, headers: interestingHeaders(res.headers), body };
}

function short(v: unknown, n = 400): string {
  const s = typeof v === "string" ? v : JSON.stringify(v);
  return s.length > n ? `${s.slice(0, n)}…` : s;
}

const orderTool = {
  type: "function",
  function: {
    name: "get_order_status",
    description: "Look up the status of a customer order by its ID.",
    parameters: {
      type: "object",
      properties: { order_id: { type: "string", description: "Order ID, e.g. A-1042" } },
      required: ["order_id"],
    },
  },
};

async function probeModels() {
  console.log("\n## GET /models");
  const r = await call("/models?type=hosted");
  console.log("status", r.status, "headers", r.headers);
  const data = (r.body as { data?: { id: string }[] })?.data;
  console.log(data ? data.map((m) => m.id).join(", ") : short(r.body));
}

async function probeCompletion(model: string) {
  const r = await call("/chat/completions", {
    body: { model, messages: [{ role: "user", content: "Reply with the single word: pong" }], max_tokens: 20 },
  });
  const b = r.body as { choices?: { message?: { content?: string } }[]; usage?: unknown };
  console.log(`  completion: ${r.status} ${r.ms}ms -> ${short(b?.choices?.[0]?.message?.content ?? r.body, 120)} usage=${short(b?.usage, 200)}`);
  if (Object.keys(r.headers).length) console.log("  rate headers:", r.headers);
}

async function probeTools(model: string) {
  const r = await call("/chat/completions", {
    body: {
      model,
      messages: [{ role: "user", content: "What is the status of order A-1042?" }],
      tools: [orderTool],
      tool_choice: "auto",
      max_tokens: 300,
    },
  });
  const msg = (r.body as { choices?: { message?: { tool_calls?: unknown[]; content?: string } }[] })?.choices?.[0]?.message;
  console.log(`  tools: ${r.status} ${r.ms}ms tool_calls=${short(msg?.tool_calls ?? null, 300)} content=${short(msg?.content ?? r.body, 120)}`);
}

async function probeStreamingTools(model: string) {
  const started = Date.now();
  const res = await fetch(`${BASE_URL}/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      stream: true,
      stream_options: { include_usage: true },
      messages: [{ role: "user", content: "What is the status of order A-1042?" }],
      tools: [orderTool],
      max_tokens: 300,
    }),
  });
  const text = await res.text();
  const lines = text.split("\n").filter((l) => l.startsWith("data:"));
  const hasToolDelta = lines.some((l) => l.includes("tool_calls"));
  const hasUsage = lines.some((l) => l.includes('"usage"') && !l.includes('"usage":null'));
  console.log(`  stream+tools: ${res.status} ${Date.now() - started}ms events=${lines.length} toolDelta=${hasToolDelta} usage=${hasUsage}`);
  if (!res.ok) console.log("   ", short(text));
}

async function probeStructured(model: string) {
  const r = await call("/chat/completions", {
    body: {
      model,
      messages: [{ role: "user", content: "Rate the answer '2+2=4' for correctness from 1 to 5." }],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "score",
          strict: true,
          schema: {
            type: "object",
            properties: { score: { type: "integer" }, reason: { type: "string" } },
            required: ["score", "reason"],
            additionalProperties: false,
          },
        },
      },
      max_tokens: 200,
    },
  });
  const content = (r.body as { choices?: { message?: { content?: string } }[] })?.choices?.[0]?.message?.content;
  console.log(`  json_schema: ${r.status} ${r.ms}ms -> ${short(content ?? r.body, 200)}`);
}

async function probeBuiltins(model: string) {
  console.log(`\n## Built-in tools via /responses (${model})`);
  const cases: [string, unknown[], string][] = [
    ["web_search", [{ type: "web_search" }], "What is the latest stable version of Node.js? Search the web."],
    ["code_execution", [{ type: "code_execution" }], "Use code to compute 37 * 91 / 7 exactly."],
    ["code_interpreter", [{ type: "code_interpreter", container: { type: "auto" } }], "Use code to compute 37 * 91 / 7 exactly."],
  ];
  for (const [name, tools, input] of cases) {
    const r = await call("/responses", { body: { model, input, tools, max_output_tokens: 300 } });
    const out = (r.body as { output?: { type: string }[]; output_text?: string })?.output;
    console.log(`  ${name}: ${r.status} ${r.ms}ms output types=${short(out?.map((o) => o.type) ?? null)} body=${short(r.body, 300)}`);
  }
  console.log("\n## Built-in tools via /chat/completions");
  const r = await call("/chat/completions", {
    body: { model, messages: [{ role: "user", content: "Search the web: latest Node.js version?" }], tools: [{ type: "web_search" }], max_tokens: 200 },
  });
  console.log(`  web_search: ${r.status} ${r.ms}ms ${short(r.body, 300)}`);
}

async function probeResponsesStream(model: string) {
  console.log(`\n## /responses stream with a function tool + code_execution (${model})`);
  const res = await fetch(`${BASE_URL}/responses`, {
    method: "POST",
    headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      stream: true,
      input: "Compute 1200 * 292 / 365 exactly using code.",
      tools: [{ type: "function", ...orderTool.function }, { type: "code_execution" }],
    }),
  });
  const types: Record<string, number> = {};
  let usage: unknown = null;
  for (const line of (await res.text()).split("\n")) {
    if (!line.startsWith("data:")) continue;
    try {
      const event = JSON.parse(line.slice(5));
      types[event.type] = (types[event.type] ?? 0) + 1;
      if (event.type === "response.completed") usage = event.response.usage;
    } catch {}
  }
  console.log("  status", res.status, "events", types);
  console.log("  usage", short(usage, 300));
}

async function probeReasoning(model: string) {
  for (const effort of ["none", "low"]) {
    const r = await call("/chat/completions", {
      body: { model, messages: [{ role: "user", content: "Reply with the word pong." }], max_tokens: 50, reasoning_effort: effort },
    });
    const b = r.body as { choices?: { message?: { content?: string } }[]; usage?: { completion_tokens_details?: { reasoning_tokens?: number } } };
    console.log(`  reasoning_effort=${effort}: ${r.status} ${r.ms}ms content=${short(b?.choices?.[0]?.message?.content ?? null, 60)} reasoning_tokens=${b?.usage?.completion_tokens_details?.reasoning_tokens}`);
  }
}

async function probeBurst(model: string) {
  console.log(`\n## Burst of ${BURST} parallel requests (${model}, max_tokens=1)`);
  const results = await Promise.all(
    Array.from({ length: BURST }, () =>
      call("/chat/completions", { body: { model, messages: [{ role: "user", content: "hi" }], max_tokens: 1 } }),
    ),
  );
  const counts: Record<number, number> = {};
  for (const r of results) counts[r.status] = (counts[r.status] ?? 0) + 1;
  console.log("  status counts:", counts);
  const limited = results.find((r) => r.status === 429);
  if (limited) console.log("  first 429 headers:", limited.headers, "body:", short(limited.body, 400));
  else console.log("  headers of last:", results.at(-1)?.headers);
}

async function main() {
  console.log("Base URL:", BASE_URL);
  await probeModels();
  for (const model of CANDIDATES) {
    console.log(`\n## ${model}`);
    await probeCompletion(model);
    await probeTools(model);
    await probeStreamingTools(model);
    await probeStructured(model);
    await probeReasoning(model);
  }
  await probeBuiltins(CANDIDATES[0]);
  await probeResponsesStream(CANDIDATES[0]);
  await probeBurst(CANDIDATES[0]);
}

main().catch((e) => {
  console.error("Probe failed:", e instanceof Error ? e.message : e);
  process.exit(1);
});
