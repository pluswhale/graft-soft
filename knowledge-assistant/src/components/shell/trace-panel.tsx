"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { Activity, X } from "lucide-react";
import { useAppState } from "@/components/app-state";
import { TraceView } from "@/components/trace/trace-view";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { db } from "@/lib/db";
import type { RetrievedChunk } from "@/lib/types";

function TraceContent() {
  const { activeTraceId, setPreview } = useAppState();
  const trace = useLiveQuery(
    () => (activeTraceId ? db.traces.get(activeTraceId) : db.traces.orderBy("createdAt").last()),
    [activeTraceId],
  );
  const openChunk = (r: RetrievedChunk) =>
    setPreview({ docTitle: r.docTitle, headingPath: r.headingPath, text: r.text, visibility: r.visibility, label: "Retrieved chunk" });

  if (!trace) {
    return (
      <div className="flex flex-col items-center px-6 pt-16 text-center">
        <div className="flex size-11 items-center justify-center rounded-xl border bg-card shadow-xs">
          <Activity className="size-5 text-primary" />
        </div>
        <p className="mt-4 text-sm font-medium">No trace yet</p>
        <p className="mt-1 max-w-60 text-xs leading-relaxed text-muted-foreground">
          Ask a question. Each step shows up here: the search query, hybrid scores, reranking, tool calls, latency, tokens and cost.
        </p>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <p className="line-clamp-2 text-sm text-muted-foreground">“{trace.question}”</p>
      <TraceView trace={trace} onOpenChunk={openChunk} />
    </div>
  );
}

export function TracePanel() {
  const { traceOpen, setTraceOpen, desktop } = useAppState();

  if (!desktop) {
    return (
      <Sheet open={traceOpen} onOpenChange={setTraceOpen}>
        <SheetContent side="bottom" className="h-[82dvh] gap-0 rounded-t-2xl p-0">
          <SheetHeader className="border-b px-4 py-3">
            <SheetTitle>Trace</SheetTitle>
            <SheetDescription className="sr-only">Steps of the latest answer</SheetDescription>
          </SheetHeader>
          <div className="scrollbar-thin flex-1 overflow-y-auto p-4">
            <TraceContent />
          </div>
        </SheetContent>
      </Sheet>
    );
  }

  if (!traceOpen) return null;
  return (
    <aside className="flex w-[400px] shrink-0 flex-col border-l bg-card/60 xl:w-[420px]" aria-label="Trace">
      <div className="flex h-12 items-center justify-between border-b px-4">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Activity className="size-4 text-primary" /> Trace
        </div>
        <Button variant="ghost" size="icon-sm" aria-label="Close trace" onClick={() => setTraceOpen(false)}>
          <X />
        </Button>
      </div>
      <div className="scrollbar-thin flex-1 overflow-y-auto p-4">
        <TraceContent />
      </div>
    </aside>
  );
}
