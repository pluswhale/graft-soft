"use client";

import { Activity, AlertCircle, ChevronRight, Code2, FileText } from "lucide-react";
import { useState } from "react";
import { useAppState } from "@/components/app-state";
import { LogoMark } from "@/components/shell/logo";
import type { AgentStatus } from "@/lib/agent";
import { fmtCost, fmtMs } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ChatMessage, Citation, ToolCallView, Trace } from "@/lib/types";
import { Markdown } from "./markdown";
import { ToolCard } from "./tool-card";

function CodeExecution({ call }: { call: ToolCallView }) {
  const [open, setOpen] = useState(false);
  const result = (call.result ?? {}) as { output?: string };
  return (
    <div>
      <button type="button" className="w-full text-left" onClick={() => setOpen(!open)} aria-expanded={open}>
        <ToolCard call={call} />
      </button>
      {open && (
        <div className="mt-1.5 overflow-hidden rounded-lg border bg-[oklch(0.22_0.02_268)] font-mono text-[11px] text-white/90">
          <div className="flex items-center gap-1.5 border-b border-white/10 px-3 py-1.5 text-white/50">
            <Code2 className="size-3" /> python
          </div>
          <pre className="scrollbar-thin overflow-x-auto px-3 py-2 leading-relaxed">{String(call.args.code ?? "")}</pre>
          {result.output && (
            <pre className="overflow-x-auto border-t border-white/10 px-3 py-2 leading-relaxed text-[oklch(0.85_0.12_160)]">
              {result.output}
            </pre>
          )}
        </div>
      )}
    </div>
  );
}

export function ToolCalls({ calls }: { calls: ToolCallView[] }) {
  if (!calls.length) return null;
  return (
    <div className="space-y-1.5">
      {calls.map((call) =>
        call.name === "code_execution" ? <CodeExecution key={call.id} call={call} /> : <ToolCard key={call.id} call={call} />,
      )}
    </div>
  );
}

export function UserMessage({ message }: { message: ChatMessage }) {
  return (
    <div className="flex justify-end">
      <div className="max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-[15px] leading-relaxed text-primary-foreground shadow-xs whitespace-pre-wrap">
        {message.content}
      </div>
    </div>
  );
}

function Sources({ citations, query }: { citations: Citation[]; query?: string }) {
  const { setPreview } = useAppState();
  if (!citations.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5 pt-1">
      {citations.map((c) => (
        <button
          key={c.n}
          type="button"
          onClick={() =>
            setPreview({ docTitle: c.docTitle, headingPath: c.headingPath, text: c.text, highlight: query, label: `Source [${c.n}]` })
          }
          className="inline-flex max-w-full items-center gap-1.5 rounded-md border bg-card px-2 py-1 text-xs text-muted-foreground transition-colors hover:border-primary/30 hover:text-foreground"
        >
          <span className="font-mono text-[10px] text-primary">{c.n}</span>
          <FileText className="size-3 shrink-0" />
          <span className="truncate">
            {c.docTitle}
            {c.headingPath.length > 1 && <span className="text-muted-foreground/70"> › {c.headingPath.at(-1)}</span>}
          </span>
        </button>
      ))}
    </div>
  );
}

function statusText(status: AgentStatus, now: number) {
  switch (status.kind) {
    case "thinking":
      return "Thinking…";
    case "searching":
      return `Searching the knowledge base for “${status.query}”…`;
    case "tool":
      return status.name === "create_ticket" ? "Creating a ticket…" : "Handing over to a human…";
    case "retrying":
      return `Busy, retrying in ${Math.max(1, Math.ceil((status.until - now) / 1000))}s…`;
  }
}

export function AssistantMessage({
  message,
  trace,
  status,
  now,
  searchQuery,
}: {
  message: Pick<ChatMessage, "content" | "citations" | "toolCalls" | "status" | "error" | "traceId">;
  trace?: Trace;
  status?: AgentStatus | null;
  now?: number;
  searchQuery?: string;
}) {
  const { setPreview, setActiveTraceId, setTraceOpen } = useAppState();
  const byNumber = new Map(message.citations.map((c) => [c.n, c]));
  const streaming = message.status === "streaming";

  return (
    <div className="flex gap-3">
      <LogoMark className="mt-0.5 size-7 shrink-0" />
      <div className="min-w-0 flex-1 space-y-3">
        <ToolCalls calls={message.toolCalls} />
        {message.content && (
          <div className={cn(streaming && "after:ml-0.5 after:inline-block after:h-4 after:w-1.5 after:translate-y-0.5 after:animate-pulse after:rounded-sm after:bg-primary/60 after:content-['']")}>
            <Markdown
              text={message.content}
              citable={(n) => byNumber.has(n)}
              onCite={(n) => {
                const c = byNumber.get(n);
                if (c) setPreview({ docTitle: c.docTitle, headingPath: c.headingPath, text: c.text, highlight: searchQuery, label: `Source [${n}]` });
              }}
            />
          </div>
        )}
        {status && (
          <div
            className={cn(
              "inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs text-muted-foreground shadow-xs",
              status.kind === "retrying" && "border-warning/40 text-[oklch(0.5_0.12_60)]",
            )}
            role="status"
          >
            <span className={cn("size-1.5 animate-pulse rounded-full bg-primary", status.kind === "retrying" && "bg-warning")} />
            {statusText(status, now ?? 0)}
          </div>
        )}
        {message.status === "error" && (
          <div className="flex items-start gap-2 rounded-lg border border-destructive/25 bg-destructive/5 px-3 py-2 text-sm text-destructive">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            {message.error}
          </div>
        )}
        {!streaming && <Sources citations={message.citations} query={searchQuery} />}
        {!streaming && trace && (
          <button
            type="button"
            onClick={() => {
              setActiveTraceId(trace.id);
              setTraceOpen(true);
            }}
            className="group inline-flex items-center gap-2 text-[11px] text-muted-foreground transition-colors hover:text-foreground"
          >
            <Activity className="size-3" />
            <span>{fmtMs(trace.totalMs)}</span>·
            <span>{(trace.totalTokens.input + trace.totalTokens.output).toLocaleString("en-US")} tokens</span>·
            <span>{fmtCost(trace.totalCost)}</span>
            <span className="inline-flex items-center text-primary opacity-0 transition-opacity group-hover:opacity-100">
              View trace <ChevronRight className="size-3" />
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
