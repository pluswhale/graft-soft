import {
  AutoModelForSequenceClassification,
  AutoTokenizer,
  pipeline,
  type FeatureExtractionPipeline,
  type PreTrainedModel,
  type PreTrainedTokenizer,
  type ProgressCallback,
} from "@huggingface/transformers";

export const EMBED_MODEL = "Xenova/bge-small-en-v1.5";
export const RERANK_MODEL = "Xenova/ms-marco-MiniLM-L-6-v2";
export const EMBED_DIM = 384;
const QUERY_PREFIX = "Represent this sentence for searching relevant passages: ";

let embedder: Promise<FeatureExtractionPipeline> | null = null;
let reranker: Promise<{ tokenizer: PreTrainedTokenizer; model: PreTrainedModel }> | null = null;

export function loadEmbedder(onProgress?: ProgressCallback) {
  embedder ??= pipeline("feature-extraction", EMBED_MODEL, { dtype: "q8", progress_callback: onProgress });
  return embedder;
}

export function loadReranker(onProgress?: ProgressCallback) {
  reranker ??= Promise.all([
    AutoTokenizer.from_pretrained(RERANK_MODEL, { progress_callback: onProgress }),
    AutoModelForSequenceClassification.from_pretrained(RERANK_MODEL, { dtype: "q8", progress_callback: onProgress }),
  ]).then(([tokenizer, model]) => ({ tokenizer, model }));
  return reranker;
}

export async function embed(texts: string[], kind: "query" | "passage"): Promise<Float32Array[]> {
  const extractor = await loadEmbedder();
  const input = kind === "query" ? texts.map((t) => QUERY_PREFIX + t) : texts;
  const output = await extractor(input, { pooling: "cls", normalize: true });
  const data = output.data as Float32Array;
  return texts.map((_, i) => data.slice(i * EMBED_DIM, (i + 1) * EMBED_DIM));
}

export async function rerank(query: string, passages: string[]): Promise<number[]> {
  if (passages.length === 0) return [];
  const { tokenizer, model } = await loadReranker();
  const inputs = tokenizer(new Array(passages.length).fill(query), {
    text_pair: passages,
    padding: true,
    truncation: true,
    max_length: 512,
  });
  const { logits } = await model(inputs);
  return Array.from(logits.data as Float32Array);
}
