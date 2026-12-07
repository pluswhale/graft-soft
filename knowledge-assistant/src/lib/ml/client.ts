"use client";

import type { MlRequest, MlResponse } from "./protocol";

type DistributiveOmit<T, K extends keyof T> = T extends unknown ? Omit<T, K> : never;
type Pending = { resolve: (value: unknown) => void; reject: (error: Error) => void };
export type ModelProgress = { embedder: number; reranker: number };

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, Pending>();
const listeners = new Set<(p: ModelProgress) => void>();
let progress: ModelProgress = { embedder: 0, reranker: 0 };
let loading: Promise<void> | null = null;

function getWorker() {
  if (worker) return worker;
  worker = new Worker(new URL("../../workers/ml.worker.ts", import.meta.url), { type: "module" });
  worker.onmessage = (event: MessageEvent<MlResponse>) => {
    const message = event.data;
    if (message.type === "progress") {
      progress = { ...progress, [message.model]: Math.max(progress[message.model], message.progress) };
      listeners.forEach((l) => l(progress));
      return;
    }
    const entry = pending.get(message.id);
    if (!entry) return;
    pending.delete(message.id);
    if (message.type === "error") entry.reject(new Error(message.message));
    else entry.resolve(message.value);
  };
  return worker;
}

function request<T>(message: DistributiveOmit<MlRequest, "id">): Promise<T> {
  const id = nextId++;
  return new Promise<T>((resolve, reject) => {
    pending.set(id, { resolve: resolve as (v: unknown) => void, reject });
    getWorker().postMessage({ ...message, id });
  });
}

export function loadModels() {
  loading ??= request<null>({ type: "load" }).then(() => {
    progress = { embedder: 1, reranker: 1 };
    listeners.forEach((l) => l(progress));
  });
  return loading;
}

export function onModelProgress(listener: (p: ModelProgress) => void) {
  listeners.add(listener);
  listener(progress);
  return () => {
    listeners.delete(listener);
  };
}

export async function embedTexts(texts: string[], kind: "query" | "passage") {
  await loadModels();
  return request<Float32Array[]>({ type: "embed", texts, kind });
}

export async function rerankPassages(query: string, passages: string[]) {
  await loadModels();
  return request<number[]>({ type: "rerank", query, passages });
}
