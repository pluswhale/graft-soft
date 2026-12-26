"use client";

import { Bot, ChevronRight, Clock, Coins, Hourglass, Search, Sparkles, Wrench } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { fmtCost, fmtMs, fmtTokens } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { RetrievedChunk, Trace, TraceStep } from "@/lib/types";
import { SearchResults } from "./search-results";

const ICONS = { llm: Bot, search: Search, tool: Wrench, answer: Sparkles, rate_limit: Hourglass } as const;

function Json({ value }: { value: unknown }) {
  return (
    <pre className="scrollbar-thin max-h-56 overflow-auto rounded-lg border bg-muted/40 p-2.5 font-mono text-[11px] leading-relaxed break-words whitespace-pre-wrap">
      {typeof value === "string" ? value : JSON.stringify(value, null, 2)}
    </pre>
  );
}

export interface SearchStepOutput {
  results: RetrievedChunk[];
  searchedChunks: number;
  candidates: number;
  timings: { embedMs: number; vectorMs: number; bm25Ms: number; rerankMs: number };
}

function StepBody({ step, onOpenChunk }: { step: TraceStep; onOpenChunk?: (r: RetrievedChunk) => void }) {
  if (step.kind === "search") {
    const out = step.output as SearchStepOutput | undefined;
    return (
      <div className="space-y-2">
        <Json value={step.input} />
        {out && (
          <>
            <div className="flex flex-wrap gap-x-1.5 text-[11px] text-muted-foreground">
              <span>{out.searchedChunks} chunks searched</span>·<span>{out.candidates} fused</span>·
              <span>embed {fmtMs(out.timings.embedMs)}</span>·<span>rerank {fmtMs(out.timings.rerankMs)}</span>
            </div>
            {out.results.length ? (
              <SearchResults results={out.results} onOpen={onOpenChunk} />
            ) : (
              <p className="text-xs text-muted-foreground">No matching chunks.</p>
            )}
          </>
        )}
      </div>
    );
  }
  return (
    <div className="space-y-2">
      {step.input !== undefined && <Json value={step.input} />}
      {step.output !== undefined && <Json value={step.output} />}
    </div>
  );
}

function Step({ step, index, onOpenChunk }: { step: TraceStep; index: number; onOpenChunk?: (r: RetrievedChunk) => void }) {
  const [open, setOpen] = useState(step.kind === "search");
  const Icon = ICONS[step.kind];
  return (
    <li className="relative pl-9">
      <span
        className={cn(
          "absolute top-1.5 left-0 flex size-6 items-center justify-center rounded-full border bg-card text-muted-foreground",
          step.kind === "search" && "border-primary/30 text-primary",
          step.kind === "tool" && "border-chart-2/40 text-chart-2",
          step.kind === "rate_limit" && "border-warning/50 text-warning",
        )}
      >
        <Icon className="size-3.5" />
      </span>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="flex w-full items-start gap-2 rounded-lg py-1 text-left"
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-sm font-medium">
            <span className="font-mono text-[10px] text-muted-foreground">{String(index + 1).padStart(2, "0")}</span>
            <span className="truncate">{step.label}</span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-muted-foreground">
            {step.kind !== "answer" && (
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3" />
                {step.kind === "tool" && step.label.startsWith("code_execution") ? "inside LLM call" : fmtMs(step.ms)}
              </span>
            )}
            {step.tokens && (
              <span>
                {fmtTokens(step.tokens.input)} in · {fmtTokens(step.tokens.output)} out
              </span>
            )}
            {step.cost !== undefined && (
              <span className="inline-flex items-center gap-1">
                <Coins className="size-3" />
                {fmtCost(step.cost)}
              </span>
            )}
            {step.model && <span className="font-mono">{step.model}</span>}
            {!!step.retries && (
              <Badge variant="outline" className="h-4 border-warning/50 px-1.5 text-[10px] text-warning">
                {step.retries} {step.retries === 1 ? "retry" : "retries"} · waited {fmtMs(step.retryWaitMs ?? 0)}
              </Badge>
            )}
          </div>
        </div>
        <ChevronRight
          className={cn("mt-1 size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-90")}
        />
      </button>
      {open && (
        <div className="pt-1 pb-3">
          <StepBody step={step} onOpenChunk={onOpenChunk} />
        </div>
      )}
    </li>
  );
}

export function TraceSummary({ trace }: { trace: Trace }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {[
        ["Latency", fmtMs(trace.totalMs)],
        ["Tokens", fmtTokens(trace.totalTokens.input + trace.totalTokens.output)],
        ["Cost", fmtCost(trace.totalCost)],
      ].map(([label, value]) => (
        <div key={label} className="rounded-lg border bg-card px-2.5 py-2">
          <div className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">{label}</div>
          <div className="mt-0.5 font-mono text-sm tabular-nums">{value}</div>
        </div>
      ))}
    </div>
  );
}

export function TraceView({ trace, onOpenChunk }: { trace: Trace; onOpenChunk?: (r: RetrievedChunk) => void }) {
  return (
    <div className="space-y-4">
      <TraceSummary trace={trace} />
      <ol className="relative space-y-1 before:absolute before:top-3 before:bottom-3 before:left-3 before:w-px before:bg-border">
        {trace.steps.map((step, i) => (
          <Step key={step.id} step={step} index={i} onOpenChunk={onOpenChunk} />
        ))}
      </ol>
    </div>
  );
}
