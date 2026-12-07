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
