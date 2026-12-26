"use client";

import { useState } from "react";
import type { Dictionary, TeamRoleId } from "@/content/types";
import { cn } from "@/lib/cn";

const BRANCHES: { id: TeamRoleId; from: number; to: number; depth: string }[] = [
  { id: "analyst", from: 1, to: 2, depth: "h-28" },
  { id: "designer", from: 2, to: 3, depth: "h-56" },
  { id: "developer", from: 3, to: 5, depth: "h-28" },
];

export function TeamDiagram({ team }: { team: Dictionary["team"] }) {
  const [selected, setSelected] = useState(1);
  const task = team.tasks[selected];
  const count = team.stages.length;
  const center = (index: number) => ((index + 0.5) / count) * 100;

  return (
    <div>
      <div role="group" aria-label={team.pickLabel} className="flex flex-col gap-4 lg:flex-row lg:items-center lg:gap-6">
        <p className="text-[0.9375rem] text-ink-secondary">{team.pickLabel}</p>
        <div className="flex flex-wrap gap-2">
          {team.tasks.map((item, index) => (
            <button
              key={item.label}
              type="button"
              aria-pressed={index === selected}
              onClick={() => setSelected(index)}
              className={cn(
                "min-h-11 rounded-full px-5 text-left text-[0.9375rem] font-semibold transition-colors duration-300",
                index === selected ? "bg-ink text-white" : "surface-matte text-ink hover:text-primary",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div aria-hidden className="relative mt-16 hidden h-[22rem] lg:block">
        <div className="absolute inset-x-0 top-0 flex">
          {team.stages.map((stage) => (
            <span key={stage} className="flex-1 text-center text-[1.0625rem] font-semibold tracking-[-0.02em]">
              {stage}
            </span>
          ))}
        </div>

        {BRANCHES.map(({ id, from, to, depth }) => {
          const on = task.roles.includes(id);
          return (
            <div
              key={id}
              data-on={on}
              className={cn("team-branch absolute top-[4.5rem]", depth)}
              style={{ left: `${center(from - 1) + 1}%`, width: `${center(to - 1) - center(from - 1) - 2}%` }}
            >
              <div className="team-branch-label">
                <p className="text-[1rem] font-semibold tracking-[-0.02em]">{team.roles[id].title}</p>
                <p className="text-[0.8125rem] leading-snug text-ink-secondary">{on ? team.roles[id].text : team.notNeeded}</p>
              </div>
            </div>
          );
        })}

        <div className="team-line absolute inset-x-0 top-[3.75rem] h-6 rounded-full" />
        {team.stages.map((stage, index) => (
          <span
            key={stage}
            className="absolute top-[4.125rem] size-3 -translate-x-1/2 rounded-full bg-white shadow-[0_0_0_3px_rgb(16_21_43/0.12)]"
            style={{ left: `${center(index)}%` }}
          />
        ))}
        <div className="surface-glass absolute bottom-0 right-0 w-[24rem] rounded-[24px] p-5">
          <p className="text-[1.0625rem] font-semibold tracking-[-0.02em] text-primary">{team.leadRole.title}</p>
          <p className="mt-1 text-[0.875rem] leading-relaxed text-ink-secondary">{team.leadRole.text}</p>
        </div>
      </div>

      <div className="mt-10 lg:sr-only">
        <p className="text-[1.125rem] font-semibold text-primary">{team.leadRole.title}</p>
        <p className="mt-1 text-[0.9375rem] leading-relaxed text-ink-secondary">{team.leadRole.text}</p>
        <ol className="relative mt-6 grid gap-7 pl-10">
          <span aria-hidden className="team-line team-line--vertical absolute inset-y-0 left-0 w-5 rounded-full" />
          {team.stages.map((stage, index) => {
            const roles = BRANCHES.filter(({ id, from, to }) => task.roles.includes(id) && index + 1 >= from && index + 1 <= to);
            return (
              <li key={stage} className="relative">
                <span aria-hidden className="absolute -left-[2.125rem] top-1.5 size-2.5 rounded-full bg-white" />
                <p className="text-[1.0625rem] font-semibold tracking-[-0.02em]">{stage}</p>
                {roles.length > 0 ? (
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {roles.map(({ id }) => (
                      <li key={id} className="rounded-full border border-primary/30 bg-white/80 px-3.5 py-1.5 text-[0.875rem] font-medium">
                        {team.roles[id].title}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            );
          })}
        </ol>
      </div>

      <p className="mt-8 text-[0.875rem] text-ink-secondary">{team.example}</p>
    </div>
  );
}
