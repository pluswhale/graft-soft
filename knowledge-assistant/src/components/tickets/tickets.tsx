"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { TicketCheck } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { db } from "@/lib/db";
import { cn } from "@/lib/utils";
import type { TicketPriority } from "@/lib/types";

const PRIORITY_STYLE: Record<TicketPriority, string> = {
  urgent: "border-destructive/30 bg-destructive/8 text-destructive",
  high: "border-warning/40 bg-warning/10 text-[oklch(0.55_0.13_60)]",
  normal: "border-primary/20 bg-accent text-accent-foreground",
  low: "border-border bg-muted text-muted-foreground",
};

export function PriorityBadge({ priority }: { priority: TicketPriority }) {
  return (
    <Badge variant="outline" className={cn("capitalize", PRIORITY_STYLE[priority])}>
      {priority}
    </Badge>
  );
}

const dateFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

export function Tickets() {
  const tickets = useLiveQuery(() => db.tickets.orderBy("createdAt").reverse().toArray(), []);
  return (
    <div className="scrollbar-thin h-full overflow-y-auto">
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 md:px-8 md:py-8">
        <PageHeader
          title="Tickets"
          description="A mock helpdesk. The assistant creates tickets here with the create_ticket tool when a question needs follow-up."
        />
        <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
          {tickets === undefined ? null : tickets.length === 0 ? (
            <div className="bg-hero-glow flex flex-col items-center px-6 py-16 text-center">
              <div className="flex size-12 items-center justify-center rounded-xl border bg-card shadow-xs">
                <TicketCheck className="size-5 text-primary" />
              </div>
              <h2 className="mt-4 font-medium">No tickets yet</h2>
              <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                Try asking the assistant: “My CSV import keeps failing on 4,000 rows. Please open a ticket.”
              </p>
            </div>
          ) : (
            <ul className="divide-y">
              {tickets.map((t) => (
                <li key={t.id} className="flex flex-col gap-2 px-4 py-4 sm:flex-row sm:items-start sm:gap-4">
                  <span className="font-mono text-xs text-muted-foreground sm:w-16 sm:pt-0.5">#{t.number}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium">{t.title}</span>
                      <PriorityBadge priority={t.priority} />
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">{t.summary}</p>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground sm:flex-col sm:items-end sm:gap-1">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="size-1.5 rounded-full bg-success" /> Open
                    </span>
                    <span>{dateFmt.format(t.createdAt)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
