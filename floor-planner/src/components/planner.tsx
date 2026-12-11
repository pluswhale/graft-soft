"use client";

import { Chat } from "@/components/chat/chat";
import { PlanCanvas } from "@/components/plan/plan-canvas";

export function Planner() {
  return (
    <div className="flex h-full flex-col lg:flex-row">
      <section className="h-[52dvh] min-w-0 shrink-0 lg:h-full lg:flex-1" aria-label="Floor plan">
        <PlanCanvas />
      </section>
      <section
        className="relative z-10 -mt-4 flex min-h-0 flex-1 flex-col rounded-t-2xl border-t bg-background shadow-[0_-8px_24px_-12px_rgb(30_40_80/0.18)] lg:mt-0 lg:w-[400px] lg:flex-none lg:rounded-none lg:border-t-0 lg:border-l lg:shadow-none xl:w-[420px]"
        aria-label="Copilot chat"
      >
        <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-border lg:hidden" />
        <Chat />
      </section>
    </div>
  );
}
