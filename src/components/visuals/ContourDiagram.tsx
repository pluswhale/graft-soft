"use client";

import { useState } from "react";
import type { Dictionary } from "@/content/types";
import { cn } from "@/lib/cn";

type Mode = "api" | "local";

type ContourDiagramProps = {
  diagram: Dictionary["security"]["diagram"];
};

function ModelDrop({ label, shown }: { label: string; shown: boolean }) {
  return (
    <div data-shown={shown} aria-hidden={!shown} className="model-drop pearl grid size-28 place-items-center lg:size-32">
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

      <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_17rem] lg:gap-0">
        <div className="surface-pearl rounded-[36px_36px_12px_36px] p-6 sm:p-9 lg:rounded-[44px_12px_12px_44px]">
          <h3 className="text-[1.5rem] font-semibold tracking-[-0.035em]">{diagram.contour}</h3>
          <p className="mt-1 text-[0.9375rem] text-ink-secondary">{diagram.contourCaption}</p>

          <div className="mt-8 grid items-center gap-5 md:grid-cols-[1fr_3rem_1fr_3rem_8rem] md:gap-0 lg:mt-12">
            <div>
              <p className="text-[0.875rem] text-ink-secondary">{diagram.systemsLabel}</p>
              <ul className="mt-2 grid grid-cols-2 gap-x-6 md:grid-cols-1">
                {diagram.systems.map((system) => (
                  <li key={system} className="border-t border-border-strong py-2 text-[1.0625rem] font-semibold tracking-[-0.02em]">
                    {system}
                  </li>
                ))}
              </ul>
            </div>
            <span aria-hidden className="contour-line relative hidden h-px md:block" />
            <div className="rounded-[24px] bg-white/75 p-5 shadow-soft">
              <p className="text-[1.25rem] font-semibold tracking-[-0.03em]">{diagram.agent}</p>
              <p className="mt-1.5 text-[0.9375rem] leading-snug text-ink-secondary">{diagram.agentNote}</p>
            </div>
            <span aria-hidden className="contour-line relative hidden h-px md:block" />
            <div className={cn("relative grid place-items-center md:min-h-32", !local && "max-md:hidden")}>
              <span
                aria-hidden
                className={cn("contour-line absolute inset-x-0 hidden h-px transition-opacity duration-300 md:block", local && "opacity-0")}
              />
              <ModelDrop label={diagram.llm} shown={local} />
            </div>
          </div>

          <p className="mt-8 flex flex-wrap items-baseline gap-x-3 border-t border-border-strong pt-4 text-[0.9375rem] lg:mt-12">
            <span className="font-semibold">{diagram.journal}</span>
            <span className="text-ink-secondary">{diagram.journalNote}</span>
          </p>
        </div>

        <div className="flex flex-col items-center justify-center gap-5 rounded-[12px_36px_36px_36px] border border-dashed border-violet/45 p-6 text-center lg:rounded-[12px_44px_44px_12px] lg:border-l-0">
          <ModelDrop label={diagram.llm} shown={!local} />
          <div aria-live="polite">
            <p className="text-[1.0625rem] font-semibold tracking-[-0.02em]">{local ? diagram.zeroCalls : diagram.outside}</p>
            <p className="mt-1.5 text-[0.9375rem] leading-snug text-ink-secondary">{local ? diagram.llmNote : diagram.outsideNote}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
