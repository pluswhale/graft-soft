"use client";

import { Bot, ChevronRight, Clock, Coins, Hourglass, ShieldAlert, ShieldCheck, Sparkles, Wrench } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { fmtCost, fmtMs, fmtTokens } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Trace, TraceStep } from "@/lib/types";

function Json({ value }: { value: unknown }) {
  return (
    <pre className="scrollbar-thin max-h-56 overflow-auto rounded-lg border bg-muted/40 p-2.5 font-mono text-[11px] leading-relaxed break-words whitespace-pre-wrap">
      {typeof value === "string" ? value : JSON.stringify(value, null, 2)}
    </pre>
  );
}

function Step({ step, index }: { step: TraceStep; index: number }) {
  const [open, setOpen] = useState(step.kind === "validator" && step.ok === false);
  const Icon =
    step.kind === "llm" ? Bot : step.kind === "tool" ? Wrench : step.kind === "rate_limit" ? Hourglass : step.kind === "answer" ? Sparkles : step.ok ? ShieldCheck : ShieldAlert;
  return (
    <li className="relative pl-9">
      <span
        className={cn(
          "absolute top-1.5 left-0 flex size-6 items-center justify-center rounded-full border bg-card text-muted-foreground",
          step.kind === "tool" && "border-chart-2/40 text-chart-2",
          step.kind === "validator" && step.ok && "border-success/40 text-success",
          step.kind === "validator" && !step.ok && "border-orange-300 bg-orange-50 text-orange-600",
          step.kind === "rate_limit" && "border-warning/50 text-warning",
          step.kind === "llm" && "border-primary/30 text-primary",
        )}
      >
        <Icon className="size-3.5" />
      </span>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-start gap-2 rounded-lg py-1 text-left">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-sm font-medium">
            <span className="font-mono text-[10px] text-muted-foreground">{String(index + 1).padStart(2, "0")}</span>
            <span className={cn("truncate", step.kind === "tool" && "font-mono text-[13px]")}>{step.label}</span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-muted-foreground">
            {(step.kind === "llm" || step.kind === "tool" || step.kind === "rate_limit") && (
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3" />
                {step.kind === "tool" && step.ms < 1 ? "<1 ms" : fmtMs(step.ms)}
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
            {step.kind === "tool" && <span>runs in the browser</span>}
            {!!step.retries && (
              <Badge variant="outline" className="h-4 border-warning/50 px-1.5 text-[10px] text-warning">
                {step.retries} {step.retries === 1 ? "retry" : "retries"} · waited {fmtMs(step.retryWaitMs ?? 0)}
              </Badge>
            )}
          </div>
        </div>
        <ChevronRight className={cn("mt-1 size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-90")} />
      </button>
      {open && (
        <div className="space-y-2 pt-1 pb-3">
          {step.input !== undefined && <Json value={step.input} />}
          {step.output !== undefined && <Json value={step.output} />}
        </div>
      )}
    </li>
  );
}

export function TraceSummary({ trace }: { trace: Trace }) {
  const tools = trace.steps.filter((s) => s.kind === "tool").length;
  const rejected = trace.steps.filter((s) => s.kind === "validator" && !s.ok).length;
  return (
    <div className="grid grid-cols-3 gap-2">
      {[
        ["Latency", fmtMs(trace.totalMs)],
        ["Tokens", fmtTokens(trace.totalTokens.input + trace.totalTokens.output)],
        ["Cost", fmtCost(trace.totalCost)],
        ["LLM calls", String(trace.steps.filter((s) => s.kind === "llm").length)],
        ["Tool calls", String(tools)],
        ["Rejected", String(rejected)],
      ].map(([label, value]) => (
        <div key={label} className="rounded-lg border bg-card px-2.5 py-2">
          <div className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">{label}</div>
          <div className="mt-0.5 font-mono text-sm tabular-nums">{value}</div>
        </div>
      ))}
    </div>
  );
}

export function TraceView({ trace }: { trace: Trace }) {
  return (
    <div className="space-y-4">
      <TraceSummary trace={trace} />
      <ol className="relative space-y-1 before:absolute before:top-3 before:bottom-3 before:left-3 before:w-px before:bg-border">
        {trace.steps.map((step, i) => (
          <Step key={step.id} step={step} index={i} />
        ))}
      </ol>
    </div>
  );
}
