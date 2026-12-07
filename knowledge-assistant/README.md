# AI Knowledge Assistant — concept demo by Graftsoft

A support assistant demo: hybrid search with local reranking, tool calling, evals and a trace panel.
Everything except the LLM runs in the browser. Work in progress (GRA-15).

## Run locally

```bash
pnpm install
cp .env.example .env.local   # then set ADAPTION_API_KEY
pnpm dev
```

## Scripts

- `pnpm probe` checks what the Adaption API supports for this key (models, function calling, built-in tools, 429 behavior).
- `pnpm build:kb` rebuilds `public/sample-kb/index.json` (chunks and precomputed embeddings for the sample knowledge base).
- `pnpm exec tsx scripts/eval-retrieval.ts` runs the golden set through the retrieval pipeline in Node and prints hit@5.

## Adaption API check (2026-12-07, `pnpm probe`)

Base URL `https://api.prod.adaptionlabs.ai/api/v1`, free-tier key.

| Check | Result |
| --- | --- |
| `GET /models?type=hosted` | `gemma-4-26b-a4b-it`, `gemma-4-31b-it`, `glm-5.3-flash`, `glm-5.2`, `qwen3.5-397b`, `qwen3.8-27b`, `nemotron-SEA-LION-v4.8-120b-a12b`, `qwen-SEA-LION-v5-397b-a17b-plus`, `deepseek-v4-flash` |
| Custom function calling, `/chat/completions` | Works on `deepseek-v4-flash`, `glm-5.3-flash`, `qwen3.8-27b`, `gemma-4-31b-it`, `qwen3.5-397b`, with and without streaming |
| Custom function calling, `/responses` | Works with streaming (`response.function_call_arguments.*` events) |
| Structured output (`json_schema`) | Works; reasoning models need a larger `max_tokens` |
| Reasoning | Most models reason by default and spend output tokens on it. `reasoning_effort: "none"` gives a clean answer on `deepseek-v4-flash`; on `glm-5.3-flash` the reasoning leaks into the answer text |
| Built-in `web_search` | Not available: `400 Requested tools are not available: web_search (disabled)`. The toggle is hidden in the UI |
| Built-in `code_execution` | Works on `/responses` only (`{"type":"code_execution"}`), also together with function tools and streaming. `/chat/completions` rejects built-in tools |
| Usage | `/responses` returns `usage.cost` per response, so the trace shows the real cost, not an estimate |
| Rate limit | 50 requests per minute per key on model calls (300 on `/models`), fixed one-minute window. Headers: `x-ratelimit-limit`, `x-ratelimit-remaining`, `x-ratelimit-reset` (epoch seconds) |
| 429 | 60 parallel requests gave 38 × 200 and 22 × 429. Body `{"error":{"type":"rate_limit_error","code":"rate_limit_exceeded"}}`, header `Retry-After` in seconds (47 in the test) |
