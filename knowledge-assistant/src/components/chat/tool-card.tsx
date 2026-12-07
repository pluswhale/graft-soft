import { Check, Code2, Headset, Loader2, Search, TicketPlus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ToolCallView } from "@/lib/types";

const META: Record<string, { icon: typeof Search; label: string }> = {
  search_knowledge_base: { icon: Search, label: "Searched knowledge base" },
  create_ticket: { icon: TicketPlus, label: "Created ticket" },
  escalate_to_human: { icon: Headset, label: "Escalated to a human" },
  code_execution: { icon: Code2, label: "Ran Python in a sandbox" },
};

function detail(call: ToolCallView): string {
  const r = (call.result ?? {}) as Record<string, unknown>;
  switch (call.name) {
    case "search_knowledge_base":
      return `“${String(call.args.query ?? "")}”${call.status === "done" ? ` · ${r.relevant ?? 0} relevant of ${r.results ?? 0}` : ""}`;
    case "create_ticket":
      return call.status === "done" ? `${r.ticket} · ${r.title} · ${r.priority}` : String(call.args.title ?? "");
    case "escalate_to_human":
      return String(call.args.reason ?? "");
    case "code_execution":
      return String(r.output ?? "").split("\n").filter(Boolean).at(-1) ?? "";
    default:
      return "";
  }
}

export function ToolCard({ call }: { call: ToolCallView }) {
  const meta = META[call.name] ?? { icon: Code2, label: call.name };
  const Icon = meta.icon;
  return (
    <div className="flex items-center gap-2.5 rounded-lg border bg-card px-3 py-2 text-xs shadow-xs">
      <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-accent text-accent-foreground">
        <Icon className="size-3.5" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 font-medium">
          {meta.label}
          <span className="hidden font-mono text-[10px] font-normal text-muted-foreground sm:inline">{call.name}</span>
        </div>
        <div className="truncate text-muted-foreground">{detail(call)}</div>
      </div>
      <span
        className={cn(
          "flex size-5 shrink-0 items-center justify-center rounded-full",
          call.status === "done" && "bg-success/12 text-success",
          call.status === "error" && "bg-destructive/10 text-destructive",
          call.status === "running" && "text-muted-foreground",
        )}
      >
        {call.status === "running" ? (
          <Loader2 className="size-3.5 animate-spin" />
        ) : call.status === "error" ? (
          <X className="size-3" />
        ) : (
          <Check className="size-3" />
        )}
      </span>
    </div>
  );
}
