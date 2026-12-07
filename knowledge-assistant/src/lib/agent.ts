"use client";

import type { ChatEvent, ErrorCode, InputItem } from "./chat-protocol";
import { LIMITS } from "./chat-protocol";
import { db, setSetting } from "./db";
import { searchKnowledgeBase } from "./retrieval";
import type { ChatMessage, Citation, RetrievedChunk, Role, TicketPriority, ToolCallView, Trace, TraceStep } from "./types";

const MAX_ROUNDS = 4;
const MIN_RERANK_SCORE = -6;

export type AgentStatus =
  | { kind: "thinking" }
  | { kind: "searching"; query: string }
  | { kind: "tool"; name: string }
  | { kind: "retrying"; waitMs: number; attempt: number; until: number };

export interface AgentCallbacks {
  onText?: (text: string) => void;
  onStatus?: (status: AgentStatus | null) => void;
  onToolCalls?: (calls: ToolCallView[]) => void;
}

export interface AgentOptions {
  question: string;
  history: ChatMessage[];
  role: Role;
  codeExecution: boolean;
  signal?: AbortSignal;
  callbacks?: AgentCallbacks;
  /** Evals run the same loop but must not create real tickets or escalations. */
  sideEffects?: boolean;
}

export interface AgentResult {
  answer: string;
  citations: Citation[];
  toolCalls: ToolCallView[];
  sources: RetrievedChunk[];
  searchedDocIds: string[];
  trace: Trace;
  error?: { code: ErrorCode | "network"; message: string; retryAfterSec?: number };
}

const newId = () => crypto.randomUUID();

function historyToInput(history: ChatMessage[]): InputItem[] {
  return history
    .filter((m) => m.status === "done" && m.content.trim())
    .slice(-12)
    .map((m) => ({ role: m.role, content: m.content.slice(0, m.role === "user" ? LIMITS.userMessageChars : 4_000) }));
}

async function* readNdjson(res: Response): AsyncGenerator<ChatEvent> {
  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let nl: number;
    while ((nl = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (line) yield JSON.parse(line) as ChatEvent;
    }
  }
}

async function nextTicketNumber() {
  const last = await db.tickets.orderBy("number").last();
  return (last?.number ?? 1000) + 1;
}

const PRIORITIES: TicketPriority[] = ["low", "normal", "high", "urgent"];

export async function runAgent(options: AgentOptions): Promise<AgentResult> {
  const { question, role, codeExecution, signal, callbacks = {}, sideEffects = true } = options;
  const started = performance.now();
  const steps: TraceStep[] = [];
  const toolCalls: ToolCallView[] = [];
  const sources: RetrievedChunk[] = [];
  const searchedDocIds = new Set<string>();
  const input: InputItem[] = [...historyToInput(options.history), { role: "user", content: question }];
  let answer = "";
  let error: AgentResult["error"];

  const emitTools = () => callbacks.onToolCalls?.(toolCalls.map((t) => ({ ...t })));

  const sourceNumber = (chunk: RetrievedChunk) => {
    const existing = sources.findIndex((s) => s.chunkId === chunk.chunkId);
    if (existing >= 0) return existing + 1;
    sources.push(chunk);
    return sources.length;
  };

  for (let round = 0; round < MAX_ROUNDS && !error; round++) {
    callbacks.onStatus?.({ kind: "thinking" });
    const callStarted = performance.now();
    const pendingCalls: { callId: string; name: string; arguments: string }[] = [];
    const codeSteps: TraceStep[] = [];
    let roundText = "";
    const separator = answer && !/\s$/.test(answer) ? "\n\n" : "";

    let res: Response;
    try {
      res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input, role, codeExecution }),
        signal,
      });
    } catch (e) {
      if (signal?.aborted) throw e;
      error = { code: "network", message: "Network error. Check your connection and try again." };
      break;
    }

    for await (const event of readNdjson(res)) {
      switch (event.type) {
        case "retry":
          callbacks.onStatus?.({ kind: "retrying", waitMs: event.waitMs, attempt: event.attempt, until: Date.now() + event.waitMs });
          break;
        case "text":
          if (!roundText) callbacks.onStatus?.(null);
          roundText += event.delta;
          callbacks.onText?.(answer + separator + roundText);
          break;
        case "tool_call":
          pendingCalls.push(event);
          break;
        case "code_execution": {
          const output = [event.stdout, event.stderr].filter(Boolean).join("\n").trim();
          toolCalls.push({
            id: event.id,
            name: "code_execution",
            args: { code: event.code },
            result: { output, exitCode: event.exitCode },
            status: event.exitCode === 0 || event.exitCode === null ? "done" : "error",
          });
          emitTools();
          codeSteps.push({
            id: newId(),
            kind: "tool",
            label: "code_execution (Adaption sandbox)",
            input: event.code,
            output: output || "(no output)",
            ms: 0,
          });
          break;
        }
        case "done":
          if (event.retries) {
            steps.push({
              id: newId(),
              kind: "rate_limit",
              label: `Rate limited · ${event.retries} ${event.retries === 1 ? "retry" : "retries"}`,
              output: { waitedMs: Math.round(event.retryWaitMs), note: "Waited for Retry-After, then retried." },
              ms: event.retryWaitMs,
            });
          }
          steps.push({
            id: newId(),
            kind: "llm",
            label: `LLM call ${round + 1}${pendingCalls.length ? ` → ${pendingCalls.map((c) => c.name).join(", ")}` : " → answer"}`,
            model: event.model,
            input: { messages: input.length, tools: codeExecution ? 4 : 3, queueMs: Math.round(event.queueMs) },
            output: pendingCalls.length
              ? pendingCalls.map((c) => ({ tool: c.name, arguments: safeJson(c.arguments) }))
              : roundText,
            ms: performance.now() - callStarted,
            tokens: { input: event.usage.input, output: event.usage.output },
            cost: event.usage.cost,
            retries: event.retries,
            retryWaitMs: event.retryWaitMs,
          });
          steps.push(...codeSteps);
          break;
        case "error":
          error = { code: event.code, message: event.message, retryAfterSec: event.retryAfterSec };
          break;
      }
    }
    callbacks.onStatus?.(null);
    if (roundText) answer += separator + roundText;
    if (error || pendingCalls.length === 0) break;

    for (const call of pendingCalls) {
      const args = safeJson(call.arguments) as Record<string, unknown>;
      const view: ToolCallView = { id: call.callId, name: call.name, args, status: "running" };
      toolCalls.push(view);
      emitTools();
      const toolStarted = performance.now();
      let output: string;

      if (call.name === "search_knowledge_base") {
        const query = String(args.query ?? question).slice(0, 300);
        callbacks.onStatus?.({ kind: "searching", query });
        const out = await searchKnowledgeBase(query, role);
        out.results.forEach((r) => searchedDocIds.add(r.docId));
        const relevant = out.results.filter((r) => (r.scores.rerank ?? 0) >= MIN_RERANK_SCORE);
        output = relevant.length
          ? relevant
              .map((r) => `[${sourceNumber(r)}] ${r.docTitle} › ${r.headingPath.slice(1).join(" › ") || r.headingPath[0]}\n${r.text}`)
              .join("\n\n")
          : "No relevant passages found in the knowledge base.";
        view.result = { results: out.results.length, relevant: relevant.length, top: relevant[0]?.docTitle ?? null };
        steps.push({
          id: newId(),
          kind: "search",
          label: "search_knowledge_base",
          input: { query, role, filter: role === "customer" ? "visibility = public" : "all documents" },
          output: {
            results: out.results,
            searchedChunks: out.searchedChunks,
            candidates: out.candidates.length,
            sentToModel: relevant.length,
            timings: out.timings,
          },
          ms: performance.now() - toolStarted,
        });
      } else if (call.name === "create_ticket") {
        callbacks.onStatus?.({ kind: "tool", name: call.name });
        const priority = PRIORITIES.includes(args.priority as TicketPriority) ? (args.priority as TicketPriority) : "normal";
        const ticket = {
          id: newId(),
          number: sideEffects ? await nextTicketNumber() : 0,
          title: String(args.title ?? "Support request").slice(0, 140),
          priority,
          summary: String(args.summary ?? "").slice(0, 1_000),
          status: "open" as const,
          createdAt: Date.now(),
        };
        if (sideEffects) await db.tickets.add(ticket);
        view.result = { ticket: ticket.number ? `#${ticket.number}` : "(dry run)", title: ticket.title, priority };
        output = JSON.stringify({ ok: true, ticket_number: ticket.number || "DRY-RUN", status: "open" });
        steps.push({ id: newId(), kind: "tool", label: "create_ticket", input: args, output: view.result, ms: performance.now() - toolStarted });
      } else if (call.name === "escalate_to_human") {
        callbacks.onStatus?.({ kind: "tool", name: call.name });
        const reason = String(args.reason ?? "").slice(0, 300);
        if (sideEffects) await setSetting("escalation", { reason, at: Date.now() });
        view.result = { escalated: true, reason };
        output = JSON.stringify({ ok: true, message: "A human agent will join this conversation shortly." });
        steps.push({ id: newId(), kind: "tool", label: "escalate_to_human", input: args, output: view.result, ms: performance.now() - toolStarted });
      } else {
        output = JSON.stringify({ ok: false, error: "Unknown tool" });
        view.status = "error";
      }

      if (view.status !== "error") view.status = "done";
      view.ms = performance.now() - toolStarted;
      emitTools();
      input.push({ type: "function_call", call_id: call.callId, name: call.name, arguments: call.arguments });
      input.push({ type: "function_call_output", call_id: call.callId, output: output.slice(0, LIMITS.toolOutputChars) });
    }
    if (input.length > LIMITS.inputItems) break;
  }

  const citations = extractCitations(answer, sources);
  if (!error && !answer.trim()) error = { code: "upstream", message: "The assistant did not return an answer. Please try again." };
  if (answer.trim()) {
    steps.push({
      id: newId(),
      kind: "answer",
      label: "Final answer",
      output: { characters: answer.length, citations: citations.map((c) => `[${c.n}] ${c.docTitle}`) },
      ms: 0,
    });
  }

  const llmSteps = steps.filter((s) => s.kind === "llm");
  const trace: Trace = {
    id: newId(),
    question,
    role,
    steps,
    totalMs: performance.now() - started,
    totalTokens: {
      input: llmSteps.reduce((s, x) => s + (x.tokens?.input ?? 0), 0),
      output: llmSteps.reduce((s, x) => s + (x.tokens?.output ?? 0), 0),
    },
    totalCost: llmSteps.reduce((s, x) => s + (x.cost ?? 0), 0),
    createdAt: Date.now(),
  };

  return { answer, citations, toolCalls, sources, searchedDocIds: [...searchedDocIds], trace, error };
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return {};
  }
}

export function extractCitations(answer: string, sources: RetrievedChunk[]): Citation[] {
  const used = new Set<number>();
  for (const match of answer.matchAll(/\[(\d{1,2})\]/g)) used.add(Number(match[1]));
  return [...used]
    .filter((n) => n >= 1 && n <= sources.length)
    .sort((a, b) => a - b)
    .map((n) => {
      const s = sources[n - 1];
      return { n, chunkId: s.chunkId, docTitle: s.docTitle, headingPath: s.headingPath, text: s.text };
    });
}
