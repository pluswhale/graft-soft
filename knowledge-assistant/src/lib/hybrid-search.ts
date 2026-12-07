import MiniSearch from "minisearch";
import type { ChunkRecord, RetrievedChunk, Role } from "./types";

export const CANDIDATES = 20;
export const RRF_K = 60;
export const TOP_K = 5;

export interface HybridIndex {
  chunks: ChunkRecord[];
  byId: Map<string, ChunkRecord>;
  bm25: MiniSearch<ChunkRecord>;
}

export function buildHybridIndex(chunks: ChunkRecord[]): HybridIndex {
  const bm25 = new MiniSearch<ChunkRecord>({
    fields: ["text", "heading", "docTitle"],
    storeFields: [],
    extractField: (doc, field) =>
      field === "heading" ? doc.headingPath.join(" ") : String((doc as unknown as Record<string, unknown>)[field] ?? ""),
    searchOptions: { boost: { heading: 1.5, docTitle: 1.2 }, prefix: true, fuzzy: 0.15 },
  });
  bm25.addAll(chunks);
  return { chunks, byId: new Map(chunks.map((c) => [c.id, c])), bm25 };
}

export const allowedForRole = (index: HybridIndex, role: Role) =>
  role === "agent" ? index.chunks : index.chunks.filter((c) => c.visibility === "public");

const dot = (a: Float32Array, b: Float32Array) => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
};

export interface SearchTimings {
  embedMs: number;
  vectorMs: number;
  bm25Ms: number;
  rerankMs: number;
  totalMs: number;
}

export interface SearchOutput {
  query: string;
  role: Role;
  searchedChunks: number;
  results: RetrievedChunk[];
  candidates: RetrievedChunk[];
  timings: SearchTimings;
}

export async function hybridSearch(
  index: HybridIndex,
  query: string,
  role: Role,
  embedQuery: (q: string) => Promise<Float32Array>,
  rerank: (q: string, passages: string[]) => Promise<number[]>,
): Promise<SearchOutput> {
  const now = () => performance.now();
  const t0 = now();
  const allowed = allowedForRole(index, role);
  const allowedIds = new Set(allowed.map((c) => c.id));

  const tEmbed = now();
  const queryVector = await embedQuery(query);
  const embedMs = now() - tEmbed;

  const tVector = now();
  const vectorRanked = allowed
    .map((c) => ({ id: c.id, score: dot(queryVector, c.embedding) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, CANDIDATES);
  const vectorMs = now() - tVector;

  const tBm25 = now();
  const bm25Ranked = index.bm25
    .search(query, { filter: (r) => allowedIds.has(r.id as string) })
    .slice(0, CANDIDATES)
    .map((r) => ({ id: r.id as string, score: r.score }));
  const bm25Ms = now() - tBm25;

  const fused = new Map<string, RetrievedChunk>();
  const entry = (id: string): RetrievedChunk => {
    let e = fused.get(id);
    if (!e) {
      const c = index.byId.get(id)!;
      e = {
        chunkId: c.id,
        docId: c.docId,
        docTitle: c.docTitle,
        headingPath: c.headingPath,
        text: c.text,
        visibility: c.visibility,
        scores: { vector: null, bm25: null, fused: 0, rerank: null },
        ranks: { vector: null, bm25: null },
      };
      fused.set(id, e);
    }
    return e;
  };
  vectorRanked.forEach((r, i) => {
    const e = entry(r.id);
    e.scores.vector = r.score;
    e.ranks.vector = i + 1;
    e.scores.fused += 1 / (RRF_K + i + 1);
  });
  bm25Ranked.forEach((r, i) => {
    const e = entry(r.id);
    e.scores.bm25 = r.score;
    e.ranks.bm25 = i + 1;
    e.scores.fused += 1 / (RRF_K + i + 1);
  });
  const candidates = [...fused.values()].sort((a, b) => b.scores.fused - a.scores.fused).slice(0, CANDIDATES);

  const tRerank = now();
  const rerankScores = await rerank(
    query,
    candidates.map((c) => `${c.headingPath.join(" > ")}\n${c.text}`),
  );
  candidates.forEach((c, i) => (c.scores.rerank = rerankScores[i]));
  const rerankMs = now() - tRerank;

  const results = [...candidates].sort((a, b) => (b.scores.rerank ?? 0) - (a.scores.rerank ?? 0)).slice(0, TOP_K);
  return { query, role, searchedChunks: allowed.length, results, candidates, timings: { embedMs, vectorMs, bm25Ms, rerankMs, totalMs: now() - t0 } };
}
