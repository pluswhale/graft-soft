import Dexie, { type EntityTable } from "dexie";
import type { ChatMessage, ChunkRecord, DocRecord, EvalRun, JudgeScores, TicketRecord, Trace } from "./types";

export interface KeyValue {
  key: string;
  value: unknown;
}

export interface JudgeCacheEntry {
  hash: string;
  scores: JudgeScores;
  createdAt: number;
}

export const db = new Dexie("graftsoft-knowledge-assistant") as Dexie & {
  documents: EntityTable<DocRecord, "id">;
  chunks: EntityTable<ChunkRecord, "id">;
  tickets: EntityTable<TicketRecord, "id">;
  messages: EntityTable<ChatMessage, "id">;
  traces: EntityTable<Trace, "id">;
  evalRuns: EntityTable<EvalRun, "id">;
  judgeCache: EntityTable<JudgeCacheEntry, "hash">;
  settings: EntityTable<KeyValue, "key">;
};

db.version(1).stores({
  documents: "id, createdAt",
  chunks: "id, docId",
  tickets: "id, number, createdAt",
  messages: "id, createdAt",
  traces: "id, createdAt",
  evalRuns: "id, startedAt",
  judgeCache: "hash",
  settings: "key",
});

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const row = await db.settings.get(key);
  return row ? (row.value as T) : fallback;
}

export function setSetting(key: string, value: unknown) {
  return db.settings.put({ key, value });
}

export async function resetDatabase() {
  await db.transaction("rw", db.tables, () => Promise.all(db.tables.map((t) => t.clear())));
}
