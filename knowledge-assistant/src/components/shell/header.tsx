"use client";

import { ArrowUpRight, Cpu, PanelRight } from "lucide-react";
import { useAppState } from "@/components/app-state";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { LogoMark } from "./logo";
import { RoleSwitch } from "./role-switch";

function ModelStatus() {
  const { models, modelsReady, modelError } = useAppState();
  const pct = Math.round(((models.embedder + models.reranker) / 2) * 100);
  const label = modelError ? "Local models failed" : modelsReady ? "Local models ready" : `Loading local models ${pct}%`;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div className="hidden h-8 items-center gap-2 rounded-lg border bg-card px-2.5 text-xs text-muted-foreground lg:flex" tabIndex={0}>
          <Cpu className="size-3.5" />
          <span className={cn("size-1.5 rounded-full", modelError ? "bg-destructive" : modelsReady ? "bg-success" : "animate-pulse bg-warning")} />
          {label}
        </div>
      </TooltipTrigger>
      <TooltipContent className="max-w-64">
        {modelError ??
          "Embeddings (bge-small-en-v1.5) and reranking (ms-marco-MiniLM-L-6-v2) run in your browser with Transformers.js. No API calls."}
      </TooltipContent>
    </Tooltip>
  );
}

export function Header() {
  const { traceOpen, setTraceOpen } = useAppState();
  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b bg-card/80 px-4 backdrop-blur-sm md:px-6">
      <LogoMark className="size-7 md:hidden" />
      <a
        href="https://www.graftsoft.com/"
        target="_blank"
        rel="noopener noreferrer"
        className="group inline-flex h-7 items-center gap-1.5 rounded-full border border-primary/15 bg-accent px-3 text-xs font-medium text-accent-foreground transition-colors hover:border-primary/30"
      >
        <span className="hidden sm:inline">Concept demo by</span> Graftsoft
        <ArrowUpRight className="size-3 transition-transform group-hover:-translate-y-px group-hover:translate-x-px" />
      </a>
      <div className="ml-auto flex items-center gap-2">
        <ModelStatus />
        <RoleSwitch />
        <Button
          variant={traceOpen ? "secondary" : "outline"}
          size="sm"
          className="h-8"
          aria-label="Trace"
          aria-pressed={traceOpen}
          onClick={() => setTraceOpen(!traceOpen)}
        >
          <PanelRight />
          <span className="hidden sm:inline">Trace</span>
        </Button>
      </div>
    </header>
  );
}
