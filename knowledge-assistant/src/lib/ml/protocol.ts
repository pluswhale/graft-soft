export type MlRequest =
  | { type: "load"; id: number }
  | { type: "embed"; id: number; texts: string[]; kind: "query" | "passage" }
  | { type: "rerank"; id: number; query: string; passages: string[] };

export type MlResponse =
  | { type: "progress"; model: "embedder" | "reranker"; progress: number }
  | { type: "result"; id: number; value: unknown }
  | { type: "error"; id: number; message: string };
