"use client";

import { Box, Columns2, GitCompareArrows, Hand, Redo2, RotateCcw, Square, Undo2 } from "lucide-react";
import dynamic from "next/dynamic";
import { useMemo } from "react";
import { useAppState, type ViewMode } from "@/components/app-state";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { derive } from "@/lib/plan/derive";
import { diffPlans } from "@/lib/plan/diff";
import { moveFurniture, moveWallManual } from "@/lib/plan/ops";
import type { Plan, Rotation } from "@/lib/plan/types";
import { cn } from "@/lib/utils";
import { Plan2D } from "./plan-2d";
import { usePlanTween } from "./use-plan-tween";

const Plan3D = dynamic(() => import("./plan-3d"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center">
      <div className="flex items-center gap-2 rounded-full border bg-card/80 px-3 py-1.5 text-xs text-muted-foreground shadow-xs">
        <span className="size-1.5 animate-pulse rounded-full bg-primary" /> Building 3D scene…
      </div>
    </div>
  ),
});

function changedInteriorWalls(before: Plan, after: Plan) {
  const d = diffPlans(before, after);
  const exterior = new Set(derive(after).walls.filter((w) => w.exterior).map((w) => w.id));
  return new Set([...d.movedWalls, ...d.addedWalls].filter((id) => !exterior.has(id)));
}

const VIEWS: { id: ViewMode; label: string; icon: typeof Square }[] = [
  { id: "2d", label: "2D", icon: Square },
  { id: "3d", label: "3D", icon: Box },
  { id: "split", label: "Split", icon: Columns2 },
];

function PlanView2D({ plan, compact }: { plan: Plan; compact?: boolean }) {
  const { instantKey, lastChange, compare, focus, busy, commit, showToast } = useAppState();
  const frame = usePlanTween(plan, instantKey);
  const changedWalls = useMemo(() => {
    if (!lastChange) return new Set<string>();
    return changedInteriorWalls(lastChange.before, lastChange.after);
  }, [lastChange]);

  const reject = (title: string, body?: string) => showToast({ kind: "error", title, body });

  const onWallDrop = (wallId: string, offset: number) => {
    const r = moveWallManual(plan, wallId, offset);
    if (!r.ok) return reject("Validator rejected this move", r.violations[0]?.message);
    void commit(r.plan, `Moved ${wallId} by ${offset} cm`, "manual", { before: plan, focus: r.focus, instant: true });
  };
  const onFurnitureDrop = (id: string, dx: number, dy: number) => {
    const f = plan.furniture.find((x) => x.id === id);
    if (!f) return;
    const r = moveFurniture(plan, { furniture_id: id, x: f.x + dx, y: f.y + dy });
    if (!r.ok) return reject("Validator rejected this move", r.violations[0]?.message);
    void commit(r.plan, `Moved ${id}`, "manual", { before: plan, instant: true });
  };
  const onFurnitureRotate = (id: string) => {
    const f = plan.furniture.find((x) => x.id === id);
    if (!f) return;
    const r = moveFurniture(plan, { furniture_id: id, x: f.x, y: f.y, rotation: ((f.rotation + 90) % 360) as Rotation });
    if (!r.ok) return reject("This item cannot turn here", r.violations[0]?.message);
    void commit(r.plan, `Rotated ${id}`, "manual", { before: plan });
  };

  return (
    <Plan2D
      frame={frame}
      before={compare && lastChange ? lastChange.before : null}
      focus={focus}
      changedWalls={changedWalls}
      interactive={!busy}
      compact={compact}
      onWallDrop={onWallDrop}
      onFurnitureDrop={onFurnitureDrop}
      onFurnitureRotate={onFurnitureRotate}
    />
  );
}

function PlanView3D({ plan }: { plan: Plan }) {
  const { lastChange, focus } = useAppState();
  const changed = useMemo(() => {
    if (!lastChange) return new Set<string>();
    return changedInteriorWalls(lastChange.before, lastChange.after);
  }, [lastChange]);
  return <Plan3D plan={plan} focus={focus} changed={changed} />;
}

function ToolbarButton({ label, onClick, disabled, active, children }: { label: string; onClick: () => void; disabled?: boolean; active?: boolean; children: React.ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant={active ? "secondary" : "ghost"} size="icon-sm" aria-label={label} aria-pressed={active} onClick={onClick} disabled={disabled}>
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

export function PlanCanvas() {
  const { plan, view, setView, undo, redo, canUndo, canRedo, compare, setCompare, lastChange, reset, busy, desktop } = useAppState();
  const effectiveView = !desktop && view === "split" ? "2d" : view;

  return (
    <div className="bg-canvas relative flex h-full min-h-0 flex-col overflow-hidden">
      <div className="absolute inset-x-3 top-3 z-10 flex items-start justify-between gap-2 md:inset-x-4 md:top-4">
        <div className="flex items-center gap-1 rounded-xl border bg-card/90 p-1 shadow-sm backdrop-blur-sm" role="tablist" aria-label="View">
          {VIEWS.filter((v) => desktop || v.id !== "split").map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={effectiveView === id}
              onClick={() => setView(id)}
              data-view={id}
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground",
                effectiveView === id && "bg-primary text-primary-foreground shadow-sm hover:text-primary-foreground",
              )}
            >
              <Icon className="size-3.5" />
              {label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-0.5 rounded-xl border bg-card/90 p-1 shadow-sm backdrop-blur-sm">
          <ToolbarButton label="Undo" onClick={() => void undo()} disabled={!canUndo}>
            <Undo2 />
          </ToolbarButton>
          <ToolbarButton label="Redo" onClick={() => void redo()} disabled={!canRedo}>
            <Redo2 />
          </ToolbarButton>
          <span className="mx-0.5 h-5 w-px bg-border" />
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={compare ? "secondary" : "ghost"}
                size="sm"
                className={cn("h-7", compare && "bg-orange-100 text-orange-700 hover:bg-orange-100")}
                aria-pressed={compare}
                onClick={() => setCompare(!compare)}
                disabled={!lastChange}
                data-action="compare"
              >
                <GitCompareArrows />
                <span className="hidden sm:inline">Before / after</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>Show the previous walls and area changes</TooltipContent>
          </Tooltip>
          <span className="mx-0.5 h-5 w-px bg-border" />
          <ToolbarButton label="Reset demo" onClick={() => void reset()} disabled={busy}>
            <RotateCcw />
          </ToolbarButton>
        </div>
      </div>

      <div className={cn("flex min-h-0 flex-1", effectiveView === "split" && "gap-3 p-3 pt-16")}>
        {plan && (effectiveView === "2d" || effectiveView === "split") && (
          <div className={cn("relative min-w-0 flex-1", effectiveView === "split" ? "rounded-2xl border bg-card/40" : "px-2 pt-14 pb-2 md:px-6 md:pt-16 md:pb-8")}>
            <PlanView2D plan={plan} compact={effectiveView === "split"} />
          </div>
        )}
        {plan && (effectiveView === "3d" || effectiveView === "split") && (
          <div className={cn("relative min-w-0 flex-1", effectiveView === "split" && "overflow-hidden rounded-2xl border bg-card/40")}>
            <PlanView3D plan={plan} />
          </div>
        )}
        {!plan && (
          <div className="flex flex-1 flex-col items-center justify-center gap-5">
            <svg viewBox="0 0 208 148" className="w-56 text-primary" aria-hidden>
              {[
                "M4 4 H204 V144 H4 Z",
                "M76 4 V144",
                "M120 4 V144",
                "M4 100 H76",
                "M120 88 H204",
              ].map((d, i) => (
                <path key={d} d={d} fill="none" stroke="currentColor" strokeWidth={i ? 2 : 4} strokeLinecap="round" className="plan-draw" style={{ animationDelay: `${i * 0.18}s` }} />
              ))}
            </svg>
            <div className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
              <span className="size-1.5 animate-pulse rounded-full bg-primary" /> Loading the sample plan…
            </div>
          </div>
        )}
      </div>

      {effectiveView !== "3d" && (
        <div className="pointer-events-none absolute bottom-3 left-3 hidden flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border bg-card/85 px-3 py-2 text-[11px] text-muted-foreground shadow-xs backdrop-blur-sm md:flex md:bottom-4 md:left-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-4 rounded-[2px] bg-[#252c3d]" /> Exterior
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="bg-hatch h-2 w-4 rounded-[2px] bg-[#3a4257]" /> Load-bearing
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-4 rounded-[2px] bg-[#8a93a6]" /> Partition
          </span>
          <span className="inline-flex items-center gap-1.5 text-foreground/70">
            <Hand className="size-3" /> Drag partitions and furniture
          </span>
        </div>
      )}
    </div>
  );
}
