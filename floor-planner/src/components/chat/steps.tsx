"use client";

import {
  ArrowLeftRight,
  BookOpen,
  Check,
  DoorOpen,
  Loader2,
  Merge,
  MoveHorizontal,
  PenLine,
  Scissors,
  ShieldAlert,
  Sofa,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { CATALOG, isItemType } from "@/lib/plan/catalog";
import { cn } from "@/lib/utils";
import type { AgentStep, ChatMessage } from "@/lib/types";

const META: Record<string, { icon: LucideIcon; label: (a: Record<string, unknown>) => string; detail: (a: Record<string, unknown>) => string }> = {
  move_wall: { icon: MoveHorizontal, label: () => "Move wall", detail: (a) => `${a.wall_id} · ${a.distance_cm} cm into ${a.toward_room_id}` },
  resize_room: { icon: ArrowLeftRight, label: () => "Resize room", detail: (a) => `${a.room_id} · ${a.side} ${Number(a.delta_cm) > 0 ? "+" : ""}${a.delta_cm} cm` },
  merge_rooms: { icon: Merge, label: () => "Merge rooms", detail: (a) => `${a.room_a} + ${a.room_b}` },
  split_room: { icon: Scissors, label: () => "Split room", detail: (a) => `${a.room_id} · ${a.orientation} · ${a.new_room_name}` },
  add_opening: { icon: DoorOpen, label: (a) => `Add ${a.type ?? "opening"}`, detail: (a) => `${a.wall_id} · ${a.width_cm} cm` },
  resize_opening: { icon: DoorOpen, label: () => "Resize opening", detail: (a) => `${a.opening_id} · ${a.width_cm} cm` },
  remove_opening: { icon: Trash2, label: () => "Remove opening", detail: (a) => String(a.opening_id) },
  place_furniture: {
    icon: Sofa,
    label: (a) => `Place ${isItemType(String(a.item_type)) ? CATALOG[a.item_type as keyof typeof CATALOG].label.toLowerCase() : String(a.item_type)}`,
    detail: (a) => `in ${a.room_id}${a.anchor && a.anchor !== "auto" ? ` · ${a.anchor}` : ""}`,
  },
  remove_furniture: { icon: Trash2, label: () => "Remove furniture", detail: (a) => String(a.furniture_id) },
  rename_room: { icon: PenLine, label: () => "Rename room", detail: (a) => `${a.room_id} → ${a.name}` },
  describe_plan: { icon: BookOpen, label: () => "Read the plan", detail: () => "rooms, walls, openings" },
  get_room: { icon: BookOpen, label: () => "Read room", detail: (a) => String(a.room_id) },
};

export function StepItem({ step, index }: { step: AgentStep; index: number }) {
  const meta = META[step.name] ?? { icon: BookOpen, label: () => step.name, detail: () => "" };
  const Icon = meta.icon;
  const rejected = step.status === "rejected";
  return (
    <li
      className={cn(
        "animate-in fade-in slide-in-from-bottom-1 rounded-xl border bg-card px-3 py-2 shadow-xs duration-300",
        rejected && "border-orange-200 bg-orange-50/70",
        step.status === "done" && step.changed && "border-primary/20",
      )}
    >
      <div className="flex items-center gap-2.5">
        <span
          className={cn(
            "flex size-6 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground",
            rejected && "bg-orange-100 text-orange-700",
          )}
        >
          <Icon className="size-3.5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[13px] font-medium">
            <span className="font-mono text-[10px] text-muted-foreground">{String(index + 1).padStart(2, "0")}</span>
            <span className="truncate">{meta.label(step.args)}</span>
          </div>
          <div className="truncate font-mono text-[11px] text-muted-foreground">{meta.detail(step.args)}</div>
        </div>
        {step.status === "running" && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
        {step.status === "done" && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
            <Check className="size-3" /> {step.changed ? "Applied" : "Read"}
          </span>
        )}
        {rejected && (
          <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-medium text-orange-700">
            <ShieldAlert className="size-3" /> Rejected
          </span>
        )}
      </div>
      {rejected && step.violations?.[0] && (
        <p className="mt-1.5 border-t border-orange-200/70 pt-1.5 text-xs leading-relaxed text-orange-900/80">
          <span className="font-medium">Validator:</span> {step.violations[0].message}
        </p>
      )}
    </li>
  );
}

export function StepList({ steps }: { steps: AgentStep[] }) {
  if (!steps.length) return null;
  return (
    <ol className="space-y-1.5">
      {steps.map((s, i) => (
        <StepItem key={s.id} step={s} index={i} />
      ))}
    </ol>
  );
}

export function AreaChanges({ areas }: { areas: NonNullable<ChatMessage["areas"]> }) {
  if (!areas.length) return null;
  return (
    <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
      <div className="border-b bg-muted/40 px-3 py-1.5 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Area changes</div>
      <table className="w-full text-xs">
        <tbody>
          {areas.map((r) => {
            const delta = r.before !== null && r.after !== null ? Math.round((r.after - r.before) * 10) / 10 : null;
            return (
              <tr key={r.id} className="border-b last:border-0">
                <td className="px-3 py-1.5 font-medium">{r.name}</td>
                <td className="px-2 py-1.5 text-right font-mono text-muted-foreground tabular-nums">{r.before === null ? "—" : `${r.before.toFixed(1)}`}</td>
                <td className="px-1 py-1.5 text-center text-muted-foreground">→</td>
                <td className="px-2 py-1.5 text-right font-mono tabular-nums">{r.after === null ? "merged" : `${r.after.toFixed(1)} m²`}</td>
                <td className="w-16 px-3 py-1.5 text-right">
                  {delta !== null && delta !== 0 && (
                    <span className={cn("rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold", delta > 0 ? "bg-emerald-50 text-emerald-700" : "bg-orange-50 text-orange-700")}>
                      {delta > 0 ? "+" : ""}
                      {delta.toFixed(1)}
                    </span>
                  )}
                  {r.before === null && <span className="rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-semibold text-accent-foreground">new</span>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
