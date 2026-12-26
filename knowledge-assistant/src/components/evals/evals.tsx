"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { Check, ChevronRight, FlaskConical, Gauge, Loader2, Lock, Minus, Play, Square, X } from "lucide-react";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { useAppState } from "@/components/app-state";
import { PageHeader } from "@/components/page-header";
import { Markdown } from "@/components/chat/markdown";
import { TraceView } from "@/components/trace/trace-view";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { db } from "@/lib/db";
import { EvalCapacityError, GOLDEN_SET, runEvals, summarize, type EvalProgress } from "@/lib/evals";
import { fmtCost, fmtMs } from "@/lib/format";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";
import type { EvalResult, EvalRun, RetrievedChunk } from "@/lib/types";

const KIND_LABEL: Record<EvalResult["kind"], string> = {
  answerable: "Answerable",
  no_answer: "Not in KB",
  access: "Access check",
};

const dateFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

function PassFail({ value }: { value: boolean | null }) {
  if (value === null) return <Minus className="mx-auto size-3.5 text-muted-foreground/50" aria-label="Not applicable" />;
  return value ? (
    <span className="mx-auto flex size-5 items-center justify-center rounded-full bg-success/12 text-success" aria-label="Pass">
      <Check className="size-3" />
    </span>
  ) : (
    <span className="mx-auto flex size-5 items-center justify-center rounded-full bg-destructive/10 text-destructive" aria-label="Fail">
      <X className="size-3" />
    </span>
  );
}

function Score({ value }: { value: number | undefined }) {
  if (value === undefined) return <span className="text-muted-foreground">—</span>;
  const color = value >= 4 ? "text-success" : value >= 3 ? "text-[oklch(0.55_0.13_60)]" : "text-destructive";
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="flex gap-0.5" aria-hidden>
        {[1, 2, 3, 4, 5].map((i) => (
          <span key={i} className={cn("h-2.5 w-1 rounded-full", i <= value ? "bg-current" : "bg-border")} />
        ))}
      </span>
      <span className={cn("font-mono text-xs tabular-nums", color)}>{value}</span>
    </span>
  );
}

function SummaryCards({ run }: { run: EvalRun }) {
  const s = summarize(run);
  const cards: [string, string, string, string?][] = [
    ["Retrieval hit@5", s.hit.total ? `${s.hit.pass}/${s.hit.total}` : "—", "", "Expected source in top 5"],
    ["Faithfulness", s.faithfulness ? s.faithfulness.toFixed(2) : "—", s.faithfulness ? "/5" : "", "LLM judge"],
    ["Correctness", s.correctness ? s.correctness.toFixed(2) : "—", s.correctness ? "/5" : "", "LLM judge"],
    ["Refusals", s.refusal.total ? `${s.refusal.pass}/${s.refusal.total}` : "—", "", "“Not found” when expected"],
    ["Avg latency", s.avgMs ? (s.avgMs / 1000).toFixed(1) : "—", s.avgMs ? "s" : "", s.p95Ms ? `p95 ${fmtMs(s.p95Ms)}` : undefined],
    ["Total cost", s.totalCost.toFixed(4), "cr", `${s.completed} questions + judge`],
  ];
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      {cards.map(([label, value, unit, hint]) => (
        <div key={label} className="rounded-xl border bg-card px-4 py-3 shadow-xs">
          <div className="text-xs text-muted-foreground">{label}</div>
          <div className="mt-1 font-mono text-xl font-medium tabular-nums">
            {value}
            {unit && <span className="ml-0.5 text-sm text-muted-foreground">{unit}</span>}
          </div>
          {hint && <div className="mt-0.5 truncate text-[11px] text-muted-foreground">{hint}</div>}
        </div>
      ))}
    </div>
  );
}

function ResultRow({ result, index }: { result: EvalResult; index: number }) {
  const [open, setOpen] = useState(false);
  const { setPreview } = useAppState();
  const openChunk = (r: RetrievedChunk) =>
    setPreview({ docTitle: r.docTitle, headingPath: r.headingPath, text: r.text, visibility: r.visibility, label: "Retrieved chunk" });
  return (
    <Fragment>
      <tr className="cursor-pointer border-b transition-colors hover:bg-muted/40" onClick={() => setOpen(!open)} aria-expanded={open}>
        <td className="py-3 pr-2 pl-4 align-top font-mono text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <ChevronRight className={cn("size-3 transition-transform", open && "rotate-90")} />
            {String(index + 1).padStart(2, "0")}
          </span>
        </td>
        <td className="py-3 pr-4 align-top">
          <div className="text-sm leading-snug">{result.question}</div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <Badge variant="outline" className="h-4.5 px-1.5 text-[10px] text-muted-foreground">
              {KIND_LABEL[result.kind]}
            </Badge>
            {result.role === "agent" && (
              <Badge variant="outline" className="h-4.5 border-warning/40 px-1.5 text-[10px] text-[oklch(0.5_0.12_60)]">
                <Lock className="size-2.5" /> Agent
              </Badge>
            )}
          </div>
        </td>
        <td className="px-2 py-3 text-center align-top">
          <PassFail value={result.hitAt5} />
        </td>
        <td className="px-2 py-3 align-top">
          <Score value={result.judge?.faithfulness} />
        </td>
        <td className="px-2 py-3 align-top">
          <Score value={result.judge?.correctness} />
        </td>
        <td className="px-2 py-3 text-center align-top">
          <PassFail value={result.refusalPass} />
        </td>
        <td className="px-2 py-3 text-right align-top font-mono text-xs tabular-nums text-muted-foreground">{fmtMs(result.ms)}</td>
        <td className="py-3 pr-4 pl-2 text-right align-top font-mono text-xs tabular-nums text-muted-foreground">
          {fmtCost(result.cost)}
        </td>
      </tr>
      {open && (
        <tr className="border-b bg-muted/20">
          <td colSpan={8} className="px-4 py-4">
            <div className="grid gap-5 lg:grid-cols-2">
              <div className="space-y-3 text-sm">
                <div>
                  <div className="mb-1 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Answer</div>
                  {result.answer ? <Markdown text={result.answer} /> : <p>{result.error ?? "—"}</p>}
                </div>
                {result.judge && (
                  <div>
                    <div className="mb-1 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Judge</div>
                    <p className="leading-relaxed text-muted-foreground">{result.judge.reasoning}</p>
                  </div>
                )}
                <div>
                  <div className="mb-1 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Reference</div>
                  <p className="leading-relaxed text-muted-foreground">
                    {GOLDEN_SET.find((g) => g.id === result.itemId)?.referenceAnswer}
                  </p>
                </div>
              </div>
              {result.trace && <TraceView trace={result.trace} onOpenChunk={openChunk} />}
            </div>
          </td>
        </tr>
      )}
    </Fragment>
  );
}

export function Evals() {
  const { appConfig, capacityUntil, setCapacityUntil } = useAppState();
  const runs = useLiveQuery(() => db.evalRuns.orderBy("startedAt").reverse().toArray(), []);
  const [reference, setReference] = useState<EvalRun | null>(null);
  const [selected, setSelected] = useState<"latest" | "reference">("latest");
  const [progress, setProgress] = useState<EvalProgress>({ kind: "idle" });
  const [capacityHit, setCapacityHit] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const now = useNow(progress.kind !== "idle", progress.kind === "pausing" ? progress.until : 0);

  useEffect(() => {
    fetch("/evals/reference-run.json")
      .then((r) => (r.ok ? r.json() : null))
      .then((run: EvalRun | null) => run && setReference({ ...run, reference: true }))
      .catch(() => {});
    return () => abortRef.current?.abort();
  }, []);

  const latest = runs?.find((r) => r.results.length > 0) ?? null;
  const running = progress.kind !== "idle";
  const shown = useMemo(() => {
    if (running && runs?.[0]) return runs[0];
    if (selected === "reference" || capacityHit || !latest) return reference;
    return latest;
  }, [running, runs, selected, capacityHit, latest, reference]);

  const start = async () => {
    if (!appConfig || running || capacityUntil > Date.now()) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setCapacityHit(false);
    setSelected("latest");
    setProgress({ kind: "running", index: 0 });
    try {
      await runEvals({ rpm: appConfig.rpm, model: appConfig.chatModel, judgeModel: appConfig.judgeModel, signal: controller.signal, onProgress: setProgress });
    } catch (error) {
      if (error instanceof EvalCapacityError) {
        setCapacityHit(true);
        setCapacityUntil(Date.now() + 60_000);
      }
    } finally {
      setProgress({ kind: "idle" });
      abortRef.current = null;
    }
  };

  const total = GOLDEN_SET.length;
  const doneCount = running ? (runs?.[0]?.results.length ?? 0) : 0;

  return (
    <div className="scrollbar-thin h-full overflow-y-auto">
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 md:px-8 md:py-8">
        <PageHeader
          title="Evals"
          description={`A golden set of ${total} questions with expected sources and reference answers. Retrieval is scored locally; an LLM judge scores faithfulness and correctness.`}
          actions={
            running ? (
              <Button variant="outline" onClick={() => abortRef.current?.abort()}>
                <Square className="fill-current" /> Stop
              </Button>
            ) : (
              <Button onClick={start} disabled={!appConfig || capacityUntil > now}>
                <Play className="fill-current" /> Run evals
              </Button>
            )
          }
        />

        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {appConfig && (
            <>
              <span className="rounded-md border bg-card px-2 py-1">
                Chat <span className="font-mono text-foreground">{appConfig.chatModel}</span>
              </span>
              <span className="rounded-md border bg-card px-2 py-1">
                Judge <span className="font-mono text-foreground">{appConfig.judgeModel}</span>
              </span>
              <span className="rounded-md border bg-card px-2 py-1">
                Sequential · paced to <span className="font-mono text-foreground">{appConfig.rpm}</span> requests/min
              </span>
            </>
          )}
          {!running && reference && latest && (
            <div role="group" aria-label="Run" className="ml-auto inline-flex h-7 rounded-md border bg-muted/50 p-0.5">
              {(["latest", "reference"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={selected === v}
                  onClick={() => setSelected(v)}
                  className={cn(
                    "rounded px-2.5 text-[11px] font-medium text-muted-foreground",
                    selected === v && "bg-card text-foreground shadow-xs ring-1 ring-border",
                  )}
                >
                  {v === "latest" ? "Your run" : "Reference run"}
                </button>
              ))}
            </div>
          )}
        </div>

        {running && (
          <div className="rounded-xl border bg-card p-4 shadow-xs" role="status">
            <div className="mb-2 flex items-center justify-between gap-3 text-sm">
              <span className="inline-flex items-center gap-2 font-medium">
                {progress.kind === "pausing" ? <Gauge className="size-4 text-warning" /> : <Loader2 className="size-4 animate-spin text-primary" />}
                {progress.kind === "pausing"
                  ? `Pausing ${Math.max(1, Math.ceil((progress.until - now) / 1000))}s to stay under the rate limit`
                  : `Question ${Math.min(doneCount + 1, total)} of ${total}`}
              </span>
              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                {doneCount}/{total}
              </span>
            </div>
            <Progress value={(doneCount / total) * 100} className="h-1.5" />
          </div>
        )}

        {capacityHit && (
          <div className="flex items-start gap-2 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-[oklch(0.45_0.1_60)]" role="status">
            <Gauge className="mt-0.5 size-4 shrink-0" />
            Demo is at capacity, try again in a minute. Showing the saved reference run meanwhile.
          </div>
        )}

        {shown ? (
          <>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              {shown.reference ? (
                <Badge variant="secondary">Reference run</Badge>
              ) : (
                <Badge variant="secondary" className="capitalize">
                  {shown.status === "running" ? "In progress" : shown.status}
                </Badge>
              )}
              {dateFmt.format(shown.startedAt)} · {shown.results.length} of {total} questions
            </div>
            <SummaryCards run={shown} />
            <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
              <div className="scrollbar-thin overflow-x-auto">
                <table className="w-full min-w-[820px] text-left">
                  <thead>
                    <tr className="border-b bg-muted/40 text-[11px] tracking-wide text-muted-foreground uppercase">
                      <th className="w-14 py-2.5 pl-4 font-medium">#</th>
                      <th className="py-2.5 pr-4 font-medium">Question</th>
                      <th className="w-16 px-2 py-2.5 text-center font-medium">Hit@5</th>
                      <th className="w-28 px-2 py-2.5 font-medium">Faithful</th>
                      <th className="w-28 px-2 py-2.5 font-medium">Correct</th>
                      <th className="w-20 px-2 py-2.5 text-center font-medium">Refusal</th>
                      <th className="w-20 px-2 py-2.5 text-right font-medium">Latency</th>
                      <th className="w-24 py-2.5 pr-4 pl-2 text-right font-medium">Cost</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.results.map((r, i) => (
                      <ResultRow key={`${shown.id}-${r.itemId}`} result={r} index={i} />
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        ) : (
          <div className="bg-hero-glow flex flex-col items-center rounded-xl border px-6 py-16 text-center">
            <div className="flex size-12 items-center justify-center rounded-xl border bg-card shadow-xs">
              <FlaskConical className="size-5 text-primary" />
            </div>
            <h2 className="mt-4 font-medium">No eval runs yet</h2>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Run the golden set to score retrieval, faithfulness, correctness and refusals. It takes about two minutes.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
