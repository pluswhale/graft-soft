# AI Knowledge Assistant — concept demo by Graftsoft

A support assistant for a fictional SaaS company (Orbitask). It shows a modern AI stack in one small app:

- **RAG:** hybrid search (vector + BM25, fused with Reciprocal Rank Fusion) and a local cross-encoder reranker.
- **Tool calling:** knowledge base search, ticket creation, handover to a human, and a code sandbox for calculations.
- **Evals:** a golden set scored for retrieval hit@5, and by an LLM judge for faithfulness, correctness and refusals.
- **Trace panel:** every step of every answer, with latency, tokens, cost and rate-limit retries.

It is a marketing showcase, not a product. There is no database, no login and no external service except the LLM API.

## Architecture

```
Browser                                                     Server (Next.js route handlers)
───────────────────────────────────────────────            ─────────────────────────────────
Knowledge Base                                              /api/chat   ──┐
  PDF / DOCX / MD / TXT ─ parse (pdfjs, mammoth)                          │  one shared queue:
  chunk by headings (≤380 tokens, 15% overlap)              /api/judge ──┤  concurrency limit
  embed in a Web Worker (bge-small-en-v1.5) ─┐                           │  token bucket (ADAPTION_RPM)
  IndexedDB (Dexie) ◄────────────────────────┘                           │  retries on 429/5xx
                                                                          │  honoring Retry-After
Chat                                                                      │  timeout, per-IP limit
  tool loop ── POST /api/chat (NDJSON stream) ───────────────────────────┘
     │            ▲                                                       │
     │            └─ text deltas, tool calls, retry notices, usage        ▼
     ├─ search_knowledge_base ─ role filter → cosine top-20         Adaption Labs API
     │                          + BM25 top-20 (MiniSearch)          /responses (chat, code_execution)
     │                          → RRF (k=60) → cross-encoder         /chat/completions (judge, JSON)
     │                            rerank (ms-marco-MiniLM) → top 5
     ├─ create_ticket ─ IndexedDB (mock helpdesk)
     └─ escalate_to_human ─ banner in the chat

Evals: golden set → same tool loop → hit@5 (local) → /api/judge (cached in IndexedDB)
```

Key points:

- **The API key never reaches the browser.** The server owns the system prompt and the tool schemas, so the proxy cannot be used as a general-purpose LLM endpoint. Requests are validated (message length, history size, body size).
- **Access control happens before search.** In the Customer role, `internal` chunks are filtered out before vector and BM25 search, so they cannot appear in results or in the prompt.
- **The model writes the search query** in the `search_knowledge_base` arguments, using the conversation context. There is no separate query-rewrite call, so one user message costs 2 LLM calls in the usual case (tool call + answer).
- **Cost is real, not estimated,** for chat: `/responses` returns `usage.cost` in Adaption credits (`cr` in the UI). The judge uses `/chat/completions`, which does not return cost, so it is estimated from the model price table in `src/lib/pricing.ts`.

## Run locally

```bash
pnpm install
cp .env.example .env.local   # set ADAPTION_API_KEY
pnpm dev
```

The first visit loads the sample knowledge base (8 documents, precomputed embeddings) and downloads the two local models (about 60 MB, cached by the browser).

## Deploy

Vercel project `graftsoft-ai-assistant`, production at `https://ai-assistant.graftsoft.com` (each demo case gets its own subdomain). The project is not connected to Git, so pushes to the site repo do not build it. Deploy from this folder:

```bash
vercel deploy --prod
```

`ADAPTION_API_KEY` is a sensitive environment variable in the Vercel project (Production only). `.vercelignore` keeps `.env*` files out of the upload. DNS: `ai-assistant` is a CNAME at the domain registrar pointing to the value Vercel shows in the project's domain settings.

## Environment variables

| Name | Default | Purpose |
| --- | --- | --- |
| `ADAPTION_API_KEY` | — | Required. Server only. |
| `ADAPTION_BASE_URL` | `https://api.prod.adaptionlabs.ai/api/v1` | API base URL |
| `CHAT_MODEL` | `glm-5.2` | Chat model, called through `/responses` with `reasoning.effort: "none"` |
| `JUDGE_MODEL` | `deepseek-v4-flash` | LLM-as-judge model (a different model family than the chat model) |
| `ADAPTION_RPM` | `40` | Token bucket size per minute. The key limit is 50; 40 leaves headroom |
| `ADAPTION_CONCURRENCY` | `2` | Parallel upstream requests per server instance |
| `ADAPTION_TIMEOUT_MS` | `45000` | Upstream request timeout |
| `ADAPTION_MAX_RETRIES` | `4` | Retries on 429 / 5xx |
| `ADAPTION_MAX_RETRY_WAIT_MS` | `65000` | Total wait budget before showing "Demo is at capacity" |
| `IP_LIMIT_PER_MINUTE` | `30` | Best-effort, in-memory limit per client IP |

## Rate limits: how a visitor never sees a 429

| Layer | What it does |
| --- | --- |
| Fewer calls | Embeddings and reranking are local. Query rewriting is part of the tool call. Judge results are cached by hash of question + answer + model. |
| Server queue | Concurrency limit + token bucket sized by `ADAPTION_RPM`. When upstream returns 429, the bucket is blocked until `Retry-After`, so queued requests wait instead of failing. |
| Retries | 429 and 5xx are retried with exponential backoff and jitter, never shorter than `Retry-After` (or `x-ratelimit-reset`). |
| Streaming status | While a request waits, the server streams a `retry` event. The chat shows "Busy, retrying in Ns…" and the trace shows a "Rate limited" step. |
| Client | Send is disabled while an answer streams, 400 ms debounce, a 4 s minimum interval with a "Cooling down" timer, 30 messages per session. |
| Evals | Strictly one question at a time. After each question the runner pauses so the average stays under `ADAPTION_RPM`. Stop button. |
| Last resort | If the wait budget runs out: "Demo is at capacity, try again in a minute" banner. Evals then show the saved reference run. |

Checked on 2026-12-07: 45 parallel chat requests from 45 IPs all finished with an answer (the bucket queued the ones above the limit). With the key limit exhausted from outside the app, a chat request streamed a `retry` notice after 1.4 s and answered after waiting for `Retry-After`. When the wait budget ran out, the response was the soft `capacity` error, not a 429.

Limitation: the token bucket is in memory, per server instance. On Vercel several instances can run at once and do not share the bucket; the retries cover that case.

## Evals

The golden set (`src/content/golden-set.json`) has 15 questions: 11 answerable (one only for the Support agent role), 2 access checks (internal information asked as a customer) and 2 questions the knowledge base does not answer.

| Metric | How it is scored |
| --- | --- |
| Retrieval hit@5 | The expected source document is in the top 5 of any search in that answer. Local, no LLM. |
| Faithfulness, correctness | LLM judge, 1–5, with a short reason. Structured JSON output. |
| Refusals | For access checks and unanswerable questions: the judge says the assistant declined, and no internal chunk reached a customer. |
| Latency, cost | From the trace. |

Reference run (`public/evals/reference-run.json`, 2026-12-07, `glm-5.2` + `deepseek-v4-flash` judge): hit@5 11/11, faithfulness 5.00, correctness 5.00, refusals 4/4, average latency 5.9 s (p95 8.7 s), 0.0218 credits for the whole run including the judge, 120 s wall time. The set is small and written by the same team as the knowledge base, so these numbers show that the pipeline works, not how it would do on real support traffic.

`pnpm exec tsx scripts/eval-retrieval.ts` runs the retrieval part of the golden set in Node without the LLM.

## Scripts

- `pnpm probe` checks what the Adaption API supports for the key (models, function calling, built-in tools, reasoning control, 429 behavior). `pnpm probe --burst 60` triggers the rate limit.
- `pnpm build:kb` rebuilds `public/sample-kb/index.json` (chunks and embeddings of the sample knowledge base).

## Decisions and deviations from the spec

- **Chunk size is up to ~380 tokens, not 500–800.** `bge-small-en-v1.5` reads at most 512 tokens, so longer chunks would be cut before embedding. The sample documents are short, and section-sized chunks give more precise citations.
- **Parsing runs on the main thread; embedding runs in a Web Worker.** pdf.js already uses its own worker, and embedding is the heavy part.
- **Model weights come from the Hugging Face CDN** on first visit (Transformers.js default). It is static file hosting, not an API; self-hosting the ~60 MB of weights in `/public` is possible if needed.
- **No Vercel AI SDK.** The built-in `code_execution` tool works only on `/responses`, and `@ai-sdk/openai-compatible` targets `/chat/completions`. A small custom client is simpler than mixing two endpoints.
- **`web_search` is hidden.** The API returns `Requested tools are not available: web_search (disabled)` for this key.
- **Costs are shown in Adaption credits (`cr`),** because the API reports credits and the credit-to-dollar rate is not documented.
- **Upload limits:** 5 MB per file, 10 uploaded documents (the sample documents do not count), 1,000 characters per message, 30 messages per chat session.
- **Changing the role keeps the chat.** The system prompt tells the model to search again for every question, so a switch to Support agent takes effect on the next message.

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
