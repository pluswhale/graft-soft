export type Visibility = "public" | "internal";
export type Role = "customer" | "agent";
export type DocType = "md" | "txt" | "pdf" | "docx" | "paste";
export type DocStatus = "parsing" | "embedding" | "ready" | "error";

export interface DocRecord {
  id: string;
  title: string;
  fileName: string;
  type: DocType;
  visibility: Visibility;
  status: DocStatus;
  progress: number;
  error?: string;
  chunkCount: number;
  size: number;
  sample: boolean;
  createdAt: number;
}

export interface ChunkRecord {
  id: string;
  docId: string;
  docTitle: string;
  visibility: Visibility;
  headingPath: string[];
  text: string;
  position: number;
  embedding: Float32Array;
}

export type TicketPriority = "low" | "normal" | "high" | "urgent";

export interface TicketRecord {
  id: string;
  number: number;
  title: string;
  priority: TicketPriority;
  summary: string;
  status: "open";
  createdAt: number;
}

export interface RetrievedChunk {
  chunkId: string;
  docId: string;
  docTitle: string;
  headingPath: string[];
  text: string;
  visibility: Visibility;
  scores: { vector: number | null; bm25: number | null; fused: number; rerank: number | null };
  ranks: { vector: number | null; bm25: number | null };
}

export interface Citation {
  n: number;
  chunkId: string;
  docTitle: string;
  headingPath: string[];
  text: string;
  quote?: string;
}

export interface ToolCallView {
  id: string;
  name: string;
  args: Record<string, unknown>;
  result?: unknown;
  status: "running" | "done" | "error";
  ms?: number;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations: Citation[];
  toolCalls: ToolCallView[];
  traceId?: string;
  searchQuery?: string;
  status: "streaming" | "done" | "error";
  error?: string;
  createdAt: number;
}

export type TraceStepKind = "llm" | "search" | "tool" | "answer" | "rate_limit";

export interface TraceStep {
  id: string;
  kind: TraceStepKind;
  label: string;
  input?: unknown;
  output?: unknown;
  ms: number;
  tokens?: { input: number; output: number };
  cost?: number;
  retries?: number;
  retryWaitMs?: number;
  model?: string;
}

export interface Trace {
  id: string;
  question: string;
  role: Role;
  steps: TraceStep[];
  totalMs: number;
  totalTokens: { input: number; output: number };
  totalCost: number;
  createdAt: number;
}

export interface JudgeScores {
  faithfulness: number;
  correctness: number;
  refused: boolean;
  reasoning: string;
}

export interface GoldenItem {
  id: string;
  question: string;
  role: Role;
  kind: "answerable" | "no_answer" | "access";
  expectedSource: string | null;
  referenceAnswer: string;
}

export interface EvalResult {
  itemId: string;
  question: string;
  kind: GoldenItem["kind"];
  role: Role;
  answer: string;
  hitAt5: boolean | null;
  retrievedSources: string[];
  judge: JudgeScores | null;
  refusalPass: boolean | null;
  ms: number;
  cost: number;
  tokens: { input: number; output: number };
  trace: Trace | null;
  error?: string;
}

export interface EvalRun {
  id: string;
  model: string;
  judgeModel: string;
  startedAt: number;
  finishedAt?: number;
  status: "running" | "done" | "stopped" | "error";
  results: EvalResult[];
  reference?: boolean;
}
