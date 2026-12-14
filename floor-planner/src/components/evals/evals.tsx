"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { Check, ChevronRight, FlaskConical, Gauge, Loader2, Play, ShieldAlert, Square, Wand2, X } from "lucide-react";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { useAppState } from "@/components/app-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { db } from "@/lib/db";
import { EvalCapacityError, GOLDEN_SET, runEvals, summarize, type EvalProgress } from "@/lib/evals";
import { fmtCost, fmtMs } from "@/lib/format";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";
import type { EvalResult, EvalRun } from "@/lib/types";

const dateFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });

function PassFail({ value }: { value: boolean }) {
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

function SummaryCards({ run }: { run: EvalRun }) {
  const s = summarize(run);
  const pct = (p: number, t: number) => (t ? `${Math.round((p / t) * 100)}` : "—");
  const cards: [string, string, string, string][] = [
    ["Success rate", pct(s.success.pass, s.success.total), s.success.total ? "%" : "", `${s.success.pass}/${s.success.total} commands`],
    ["Valid plans", pct(s.validPlans.pass, s.validPlans.total), s.validPlans.total ? "%" : "", "Validator passes on the result"],
    ["Correct refusals", s.refusals.total ? `${s.refusals.pass}/${s.refusals.total}` : "—", "", "Rejected + explained"],
    ["Steps per request", s.avgSteps !== null ? s.avgSteps.toFixed(1) : "—", "", "Tool calls, average"],
    ["Avg latency", s.avgMs ? (s.avgMs / 1000).toFixed(1) : "—", s.avgMs ? "s" : "", s.p95Ms ? `p95 ${fmtMs(s.p95Ms)}` : ""],
    ["Total cost", s.totalCost.toFixed(4), "cr", "Incl. the judge"],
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
          <div className="mt-0.5 truncate text-[11px] text-muted-foreground">{hint}</div>
        </div>
      ))}
    </div>
  );
}

function ResultRow({ result, index }: { result: EvalResult; index: number }) {
  const [open, setOpen] = useState(false);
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
          <div className="text-sm leading-snug">{result.request}</div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <Badge variant="outline" className={cn("h-4.5 px-1.5 text-[10px]", result.expect === "refusal" ? "border-orange-200 text-orange-700" : "text-muted-foreground")}>
              {result.expect === "refusal" ? <ShieldAlert className="size-2.5" /> : <Wand2 className="size-2.5" />}
              {result.expect === "refusal" ? "Should be refused" : "Should change the plan"}
            </Badge>
          </div>
        </td>
        <td className="px-2 py-3 align-top">
          <div className="flex flex-wrap gap-1">
            {result.toolCalls.length ? (
              result.toolCalls.map((t, i) => (
                <span key={i} className={cn("rounded-md border bg-muted/40 px-1.5 py-0.5 font-mono text-[10px]", t.endsWith("✗") && "border-orange-200 bg-orange-50 text-orange-700")}>
                  {t}
                </span>
              ))
            ) : (
              <span className="text-xs text-muted-foreground">—</span>
            )}
          </div>
        </td>
        <td className="px-2 py-3 text-center align-top">
          <PassFail value={result.assertions.every((a) => a.pass)} />
        </td>
        <td className="px-2 py-3 text-center align-top">{result.judge ? <PassFail value={result.judge.pass} /> : <span className="text-xs text-muted-foreground">—</span>}</td>
        <td className="px-2 py-3 text-center align-top">
          <PassFail value={result.pass} />
        </td>
        <td className="px-2 py-3 text-right align-top font-mono text-xs tabular-nums text-muted-foreground">{fmtMs(result.ms)}</td>
        <td className="py-3 pr-4 pl-2 text-right align-top font-mono text-xs tabular-nums text-muted-foreground">{fmtCost(result.cost)}</td>
      </tr>
      {open && (
        <tr className="border-b bg-muted/20">
          <td colSpan={8} className="px-4 py-4">
            <div className="grid gap-5 lg:grid-cols-2">
              <div className="space-y-3 text-sm">
                <div>
                  <div className="mb-1 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Answer</div>
                  <p className="leading-relaxed">{result.answer || result.error || "—"}</p>
                </div>
                {result.judge && (
                  <div>
                    <div className="mb-1 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Judge</div>
                    <p className="leading-relaxed text-muted-foreground">{result.judge.reasoning}</p>
                  </div>
                )}
              </div>
              <div>
                <div className="mb-1 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Assertions</div>
                <ul className="space-y-1.5">
                  {result.assertions.map((a) => (
                    <li key={a.label} className="flex items-center gap-2 text-sm">
                      <span className={cn("flex size-4 items-center justify-center rounded-full", a.pass ? "bg-success/12 text-success" : "bg-destructive/10 text-destructive")}>
                        {a.pass ? <Check className="size-2.5" /> : <X className="size-2.5" />}
                      </span>
                      <span className="font-mono text-xs">{a.label}</span>
                    </li>
                  ))}
                  <li className="flex items-center gap-2 text-sm">
                    <span className={cn("flex size-4 items-center justify-center rounded-full", result.validPlan ? "bg-success/12 text-success" : "bg-destructive/10 text-destructive")}>
                      {result.validPlan ? <Check className="size-2.5" /> : <X className="size-2.5" />}
                    </span>
                    <span className="font-mono text-xs">Final plan passes the validator</span>
                  </li>
                </ul>
                <p className="mt-3 text-xs text-muted-foreground">
                  {result.llmCalls} LLM calls · {result.steps} tool calls
                </p>
              </div>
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
  const [selected, setSelected] = useState<"latest" | "reference">("reference");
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
    if (selected === "reference" || capacityHit || !latest) return reference ?? latest;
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
      await runEvals({
        rpm: Math.min(appConfig.rpm, appConfig.ipLimit) * 0.8,
        model: appConfig.chatModel,
        judgeModel: appConfig.judgeModel,
        signal: controller.signal,
        onProgress: setProgress,
        onResult: async (run) => {
          await db.evalRuns.put(structuredClone(run));
        },
      });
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
    <div className="scrollbar-thin bg-canvas h-full overflow-y-auto">
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 md:px-8 md:py-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight md:text-2xl">Evals</h1>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              {total} commands on the sample plan. Each one is checked with deterministic assertions on the resulting plan (room types, sizes, area changes, load-bearing walls, validator codes). An LLM judge
              is used only for refusals: does the answer explain the reason and offer an alternative.
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            {running ? (
              <Button variant="outline" onClick={() => abortRef.current?.abort()} data-action="stop-evals">
                <Square className="fill-current" /> Stop
              </Button>
            ) : (
              <Button onClick={start} disabled={!appConfig || capacityUntil > now} data-action="run-evals">
                <Play className="fill-current" /> Run evals
              </Button>
            )}
          </div>
        </div>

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
                Sequential · paced to <span className="font-mono text-foreground">{Math.round(Math.min(appConfig.rpm, appConfig.ipLimit) * 0.8)}</span> requests/min
              </span>
            </>
          )}
          {!running && reference && latest && (
            <div role="group" aria-label="Run" className="ml-auto inline-flex h-7 rounded-md border bg-muted/50 p-0.5">
              {(["reference", "latest"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={selected === v}
                  onClick={() => setSelected(v)}
                  className={cn("rounded px-2.5 text-[11px] font-medium text-muted-foreground", selected === v && "bg-card text-foreground shadow-xs ring-1 ring-border")}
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
                {progress.kind === "pausing" ? `Pausing ${Math.max(1, Math.ceil((progress.until - now) / 1000))}s to stay under the rate limit` : `Command ${Math.min(doneCount + 1, total)} of ${total}`}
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
              {dateFmt.format(shown.startedAt)} · {shown.results.length} of {total} commands · <span className="font-mono">{shown.model}</span>
            </div>
            <SummaryCards run={shown} />
            <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
              <div className="scrollbar-thin overflow-x-auto">
                <table className="w-full min-w-[900px] text-left">
                  <thead>
                    <tr className="border-b bg-muted/40 text-[11px] tracking-wide text-muted-foreground uppercase">
                      <th className="w-14 py-2.5 pl-4 font-medium">#</th>
                      <th className="py-2.5 pr-4 font-medium">Command</th>
                      <th className="w-64 px-2 py-2.5 font-medium">Tool calls</th>
                      <th className="w-20 px-2 py-2.5 text-center font-medium">Asserts</th>
                      <th className="w-16 px-2 py-2.5 text-center font-medium">Judge</th>
                      <th className="w-16 px-2 py-2.5 text-center font-medium">Pass</th>
                      <th className="w-20 px-2 py-2.5 text-right font-medium">Latency</th>
                      <th className="w-24 py-2.5 pr-4 pl-2 text-right font-medium">Cost</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.results.map((r, i) => (
                      <ResultRow key={`${shown.id}-${r.caseId}`} result={r} index={i} />
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center rounded-xl border bg-card/60 px-6 py-16 text-center">
            <div className="flex size-12 items-center justify-center rounded-xl border bg-card shadow-xs">
              <FlaskConical className="size-5 text-primary" />
            </div>
            <h2 className="mt-4 font-medium">No eval runs yet</h2>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">Run the golden set to score success rate, valid plans, refusals, steps, latency and cost. It takes about three minutes.</p>
          </div>
        )}
      </div>
    </div>
  );
}
