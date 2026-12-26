"use client";

import Dexie, { type EntityTable } from "dexie";
import { SAMPLE_PLAN } from "./plan/sample";
import type { ChatMessage, EvalRun, Snapshot, Trace } from "./types";

interface Setting {
  key: string;
  value: unknown;
}

export const db = new Dexie("graftsoft-floor-planner") as Dexie & {
  messages: EntityTable<ChatMessage, "id">;
  traces: EntityTable<Trace, "id">;
  snapshots: EntityTable<Snapshot, "id">;
  evalRuns: EntityTable<EvalRun, "id">;
  settings: EntityTable<Setting, "key">;
};

db.version(1).stores({
  messages: "id, createdAt",
  traces: "id, createdAt",
  snapshots: "++id, createdAt",
  evalRuns: "id, startedAt",
  settings: "key",
});

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const row = await db.settings.get(key);
  return row ? (row.value as T) : fallback;
}

export const setSetting = (key: string, value: unknown) => db.settings.put({ key, value });

export async function ensureSample(): Promise<number> {
  const cursor = await getSetting<number | null>("cursor", null);
  if (cursor !== null && (await db.snapshots.get(cursor))) return cursor;
  return db.transaction("rw", db.snapshots, db.settings, async () => {
    await db.snapshots.clear();
    const id = (await db.snapshots.add({ plan: SAMPLE_PLAN, label: "Sample plan", source: "sample", createdAt: Date.now() })) as number;
    await setSetting("cursor", id);
    return id;
  });
}

export async function pushSnapshot(snapshot: Omit<Snapshot, "id">): Promise<number> {
  return db.transaction("rw", db.snapshots, db.settings, async () => {
    const cursor = await getSetting<number | null>("cursor", null);
    if (cursor !== null) await db.snapshots.where("id").above(cursor).delete();
    const id = (await db.snapshots.add(snapshot)) as number;
    await setSetting("cursor", id);
    return id;
  });
}

export async function moveCursor(direction: -1 | 1): Promise<number | null> {
  return db.transaction("rw", db.snapshots, db.settings, async () => {
    const cursor = await getSetting<number | null>("cursor", null);
    if (cursor === null) return null;
    const next =
      direction < 0 ? await db.snapshots.where("id").below(cursor).last() : await db.snapshots.where("id").above(cursor).first();
    if (!next?.id) return null;
    await setSetting("cursor", next.id);
    return next.id;
  });
}

export async function resetDemo() {
  await db.transaction("rw", [db.messages, db.traces, db.snapshots, db.settings], async () => {
    await db.messages.clear();
    await db.traces.clear();
    await db.snapshots.clear();
    await db.settings.delete("cursor");
  });
  return ensureSample();
}
