"use client";

import { Plus } from "lucide-react";
import { useId, useState } from "react";
import type { StageCopy } from "@/content/types";
import { cn } from "@/lib/cn";

type StageAccordionProps = {
  stages: StageCopy[];
  workLabel: string;
  outputLabel: string;
};

function StageList({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="border-t border-border-strong pt-4">
      <h4 className="text-[0.875rem] font-semibold text-primary">{title}</h4>
      <ul className="mt-3 grid gap-2 text-[0.9375rem] leading-snug">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

export function StageAccordion({ stages, workLabel, outputLabel }: StageAccordionProps) {
  const [active, setActive] = useState(0);
  const id = useId();

  return (
    <div className="[container-type:inline-size]">
      <ol className="stages flex flex-col gap-3 lg:h-[48rem] lg:flex-row xl:h-[39rem]">
        {stages.map((stage, index) => {
          const open = index === active;
          return (
            <li key={stage.title} data-open={open} className="stage surface-matte">
              <h3 className="relative z-10 lg:h-full lg:w-[var(--tab)]">
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={`${id}-${index}`}
                  onClick={() => setActive(index)}
                  className="group flex min-h-16 w-full items-center gap-4 rounded-[28px] px-4 text-left -outline-offset-4 lg:h-full lg:flex-col lg:justify-between lg:px-0 lg:py-5"
                >
                  <span
                    className={cn(
                      "grid size-10 shrink-0 place-items-center rounded-full text-[0.9375rem] font-semibold tabular-nums",
                      open ? "pearl-fill" : "text-ink-secondary",
                    )}
                  >
                    {index + 1}
                  </span>
                  <span
                    className={cn(
                      "flex-1 text-[1.125rem] font-semibold tracking-[-0.025em] transition-colors group-hover:text-primary lg:flex-none lg:rotate-180 lg:text-[1.25rem] lg:[writing-mode:vertical-rl]",
                      open ? "text-ink" : "text-ink-secondary",
                    )}
                  >
                    {stage.title}
                  </span>
                  <Plus
                    aria-hidden
                    className={cn("mr-2 size-5 text-violet transition-transform duration-500 lg:hidden", open && "rotate-45")}
                    strokeWidth={1.75}
                  />
                </button>
              </h3>
              <div id={`${id}-${index}`} role="region" aria-label={stage.title} inert={!open} className="stage-body">
                <div className="stage-content">
                  <div className="flex h-full flex-col gap-7 px-5 pb-6 pt-2 lg:justify-between lg:gap-6 lg:py-9 lg:pl-5 lg:pr-10">
                    <div>
                      <p className="text-[0.9375rem] font-medium text-ink-secondary">{stage.duration}</p>
                      <p className="mt-3 max-w-[18ch] text-[clamp(1.625rem,1.1rem+1.7vw,2.75rem)] font-semibold leading-[1.06] tracking-[-0.04em] [text-wrap:balance]">
                        {stage.tagline}
                      </p>
                      <p className="mt-4 max-w-[42rem] text-[1rem] leading-relaxed text-ink-secondary">{stage.description}</p>
                    </div>
                    <div className="grid gap-6 sm:grid-cols-2 sm:gap-8">
                      <StageList title={workLabel} items={stage.bullets} />
                      <StageList title={outputLabel} items={stage.deliverables} />
                    </div>
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
