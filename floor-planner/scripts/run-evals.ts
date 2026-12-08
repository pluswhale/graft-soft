import { writeFileSync } from "node:fs";
import { runEvals, summarize } from "../src/lib/evals";

const base = process.env.EVAL_BASE_URL ?? "http://localhost:3100";
const rpm = Number(process.env.EVAL_RPM ?? 25);
const only = process.env.EVAL_ONLY?.split(",");

async function main() {
  const config = (await (await fetch(`${base}/api/config`)).json()) as { chatModel: string; judgeModel: string };
  const { GOLDEN_SET } = await import("../src/lib/evals");
  const controller = new AbortController();
  process.on("SIGINT", () => controller.abort());
  const run = await runEvals({
    rpm,
    model: config.chatModel,
    judgeModel: config.judgeModel,
    signal: controller.signal,
    chatEndpoint: `${base}/api/chat`,
    judgeEndpoint: `${base}/api/judge`,
    cases: only ? GOLDEN_SET.filter((c) => only.includes(c.id)) : GOLDEN_SET,
    onProgress: (p) => {
      if (p.kind === "running") process.stdout.write(`[${p.index + 1}] `);
    },
    onResult: (r) => {
      const last = r.results.at(-1);
      if (last && r.status === "running") {
        console.log(`${last.pass ? "PASS" : "FAIL"} ${last.caseId} · ${last.toolCalls.join(", ") || "no tools"} · ${(last.ms / 1000).toFixed(1)} s${last.error ? ` · ${last.error}` : ""}`);
        for (const a of last.assertions.filter((x) => !x.pass)) console.log(`     ✗ ${a.label}`);
        if (last.judge && !last.judge.pass) console.log(`     judge: ${last.judge.reasoning}`);
        if (!last.pass) console.log(`     answer: ${last.answer.replace(/\s+/g, " ").slice(0, 240)}`);
      }
    },
  });
  const s = summarize(run);
  console.log(JSON.stringify(s, null, 2));
  if (process.argv.includes("--save") && run.status === "done") {
    writeFileSync("public/evals/reference-run.json", JSON.stringify({ ...run, reference: true }, null, 2));
    console.log("saved public/evals/reference-run.json");
  }
}

void main();
