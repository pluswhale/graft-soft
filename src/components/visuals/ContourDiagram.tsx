"use client";

import { useState } from "react";
import type { Dictionary } from "@/content/types";
import { cn } from "@/lib/cn";

type Mode = "api" | "local";

type ContourDiagramProps = {
  diagram: Dictionary["security"]["diagram"];
};

function Flow({ count = 3, className }: { count?: number; className?: string }) {
  return (
    <div aria-hidden className={cn("contour-flow max-md:rotate-90 max-md:py-2", className)}>
      {Array.from({ length: count }, (_, index) => (
        <span key={index} style={{ "--i": index }} />
      ))}
    </div>
  );
}

function ModelDrop({ label, shown, className }: { label: string; shown: boolean; className?: string }) {
  return (
    <div data-shown={shown} aria-hidden={!shown} className={cn("model-drop pearl grid size-28 place-items-center lg:size-32", className)}>
      <span className="text-[1.375rem] font-semibold tracking-[-0.03em]">{label}</span>
    </div>
  );
}

export function ContourDiagram({ diagram }: ContourDiagramProps) {
  const [mode, setMode] = useState<Mode>("api");
  const local = mode === "local";

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div role="group" aria-label={diagram.label} className="surface-matte flex gap-1 rounded-full p-1">
          {(["api", "local"] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={mode === option}
              onClick={() => setMode(option)}
              className={cn(
                "min-h-11 rounded-full px-5 text-[0.9375rem] font-semibold",
                mode === option ? "pearl-fill" : "text-ink-secondary hover:text-ink",
              )}
            >
              {diagram.modes[option]}
            </button>
          ))}
        </div>
        <p className="text-[0.9375rem] text-ink-secondary">{diagram.meta}</p>
      </div>

      <div className="mt-6 grid gap-8 min-[88rem]:grid-cols-[minmax(0,1fr)_17rem] min-[88rem]:gap-6">
        <div className="surface-silver rounded-[40px] p-2.5 lg:rounded-[48px]">
          <div className="flex h-full flex-col gap-8 rounded-[31px] bg-[linear-gradient(135deg,#fff,#f3f4f8_60%,#ece9f6)] p-6 sm:p-8 lg:gap-10 lg:rounded-[39px] lg:p-10">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h3 className="text-[1.5rem] font-semibold tracking-[-0.035em]">{diagram.contour}</h3>
                <p className="mt-1 text-[0.9375rem] text-ink-secondary">{diagram.contourCaption}</p>
              </div>
              <p className="silver-chip rounded-full px-5 py-2.5 text-[0.875rem] text-ink-secondary">
                <span className="font-semibold text-ink">{diagram.journal}</span>
                <span className="max-sm:hidden"> · {diagram.journalNote}</span>
              </p>
            </div>

            <div className="grid items-center gap-6 md:grid-cols-[minmax(0,1fr)_4rem_minmax(0,1.1fr)_4rem_8rem] md:gap-0">
              <ul aria-label={diagram.systemsLabel} className="grid grid-cols-2 gap-3">
                {diagram.systems.map((system) => (
                  <li
                    key={system}
                    className="silver-chip grid min-h-16 place-items-center rounded-[20px] px-2 text-[1.0625rem] font-semibold tracking-[-0.02em] md:min-h-20"
                  >
                    {system}
                  </li>
                ))}
              </ul>
              <Flow />
              <div className="rounded-[28px] bg-white p-6 shadow-float">
                <p className="text-[1.375rem] font-semibold tracking-[-0.03em]">{diagram.agent}</p>
                <p className="mt-1.5 text-[0.9375rem] leading-snug text-ink-secondary">{diagram.agentNote}</p>
              </div>
              <Flow className={cn(!local && "max-md:hidden")} />
              <div className={cn("relative grid place-items-center md:min-h-32", !local && "max-md:hidden")}>
                <Flow
                  count={6}
                  className={cn("absolute inset-0 justify-start transition-opacity duration-300 max-md:hidden", local && "opacity-0")}
                />
                <ModelDrop label={diagram.llm} shown={local} />
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-center justify-center gap-5 px-4 text-center">
          <ModelDrop label={diagram.llm} shown={!local} className={cn(local && "max-[88rem]:hidden")} />
          <div aria-live="polite">
            <p className="text-[1.0625rem] font-semibold tracking-[-0.02em]">{local ? diagram.zeroCalls : diagram.outside}</p>
            <p className="mt-1.5 text-[0.9375rem] leading-snug text-ink-secondary">{local ? diagram.llmNote : diagram.outsideNote}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
