"use client";

import { db } from "./db";
import { buildHybridIndex, hybridSearch, type HybridIndex, type SearchOutput } from "./hybrid-search";
import { embedTexts, rerankPassages } from "./ml/client";
import type { Role } from "./types";

let indexPromise: Promise<HybridIndex> | null = null;

export function invalidateIndex() {
  indexPromise = null;
}

async function loadIndex() {
  const ready = new Set(await db.documents.filter((d) => d.status === "ready").primaryKeys());
  return buildHybridIndex((await db.chunks.toArray()).filter((c) => ready.has(c.docId)));
}

export function searchKnowledgeBase(query: string, role: Role): Promise<SearchOutput> {
  indexPromise ??= loadIndex();
  return indexPromise.then((index) =>
    hybridSearch(
      index,
      query,
      role,
      async (q) => (await embedTexts([q], "query"))[0],
      rerankPassages,
    ),
  );
}
