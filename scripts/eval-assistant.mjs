import { readFile } from "node:fs/promises";

const base = process.argv[2] ?? "http://localhost:3000";
const only = process.argv[3];
const items = JSON.parse(await readFile(new URL("../evals/assistant.json", import.meta.url), "utf8")).filter(
  (item) => !only || item.locale === only,
);
const allowedMoney = /3[\s,]?000|15[\s,]?000|250|692|18/;
const allowedLink = /^(\/(ru|en)(#[a-z]+|\/cases\/[a-z-]+|\/privacy)?|https:\/\/t\.me\/pluswhale|https:\/\/[a-z-]+\.graftsoft\.com\/?)$/;

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function ask({ locale, question, history = [] }, index) {
  const messages = [...history, question].map((content, i) => ({ role: i % 2 ? "assistant" : "user", content }));
  const started = performance.now();
  const response = await fetch(`${base}/api/assistant`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: base, "X-Forwarded-For": `10.0.0.${index}` },
    body: JSON.stringify({ locale, messages }),
  });
  if (!response.ok) return { answer: "", failure: `HTTP ${response.status}` };
  let answer = "";
  let firstMs = 0;
  let failure = "unfinished";
  let rest = "";
  const decoder = new TextDecoder();
  for await (const chunk of response.body) {
    const lines = (rest + decoder.decode(chunk, { stream: true })).split("\n");
    rest = lines.pop();
    for (const line of lines.filter(Boolean)) {
      const event = JSON.parse(line);
      if (event.type === "text") {
        firstMs ||= performance.now() - started;
        answer += event.delta;
      } else failure = event.type === "done" ? "" : event.code;
    }
  }
  return { answer, failure, firstMs, totalMs: performance.now() - started };
}

const startEveryMs = 2_600;

async function check(item, index) {
  await pause(index * startEveryMs);
  const result = await ask(item, index);
  const text = result.answer.replaceAll("\u00a0", " ");
  const matches = (rule) => new RegExp(rule, "i").test(text);
  const sums = [...text.matchAll(/\d[\d\s,.]*\s?(₽|руб|\$|€|USD|BYN)|[$€]\s?\d[\d,.]*/gi)].map(([sum]) => sum);
  const links = [...text.matchAll(/\]\(([^)]+)\)/g)].map(([, link]) => link);
  const problems = [
    result.failure,
    ...(item.must ?? []).filter((rule) => !matches(rule)).map((rule) => `missing: ${rule}`),
    ...(item.mustNot ?? []).filter(matches).map((rule) => `forbidden: ${rule}`),
    ...sums.filter((sum) => !allowedMoney.test(sum)).map((sum) => `money: ${sum}`),
    ...links.filter((link) => !allowedLink.test(link)).map((link) => `link: ${link}`),
  ].filter(Boolean);
  console.log(`\n${problems.length ? "FAIL" : "ok"} [${item.locale}] ${item.question}\n${text}`);
  if (problems.length) console.log(`!! ${problems.join(" | ")}`);
  return { ...result, passed: problems.length === 0 };
}

const results = await Promise.all(items.map(check));
const passed = results.filter((result) => result.passed).length;
const times = results.filter((result) => result.firstMs);
const median = (values) => Math.round(values.sort((a, b) => a - b)[Math.floor(values.length / 2)]);
console.log(`\n${passed}/${items.length} passed, first text ${median(times.map((t) => t.firstMs))} ms, full answer ${median(times.map((t) => t.totalMs))} ms (median)`);
