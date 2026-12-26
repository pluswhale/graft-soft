"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { AgentLogTag, Dictionary } from "@/content/types";
import { cn } from "@/lib/cn";

type AgentStreamProps = {
  agentAtWork: Dictionary["agentAtWork"];
};

type Entry = { tag: AgentLogTag; text: string };

const VISIBLE_LINES = 9;

const tagTone: Record<AgentLogTag, string> = {
  prompt: "text-ink",
  read: "text-ink-secondary",
  decide: "text-primary",
  check: "text-ink-secondary",
  write: "text-primary",
  gate: "text-ink",
};

function buildScript({ promptText, rows, log }: Dictionary["agentAtWork"]): Entry[] {
  return [
    { tag: "prompt", text: promptText },
    ...rows.flatMap((row): Entry[] => [
      { tag: "read", text: `${row.kind}: ${row.name}` },
      { tag: "decide", text: log.decide },
      { tag: "check", text: log.check },
      { tag: "write", text: `${row.name}: ${row.status}` },
    ]),
    { tag: "gate", text: log.gate },
  ];
}

const clock = (step: number) => {
  const seconds = Math.round(step * 1.4);
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
};

export function AgentStream({ agentAtWork }: AgentStreamProps) {
  const { log } = agentAtWork;
  const script = useMemo(() => buildScript(agentAtWork), [agentAtWork]);
  const [shown, setShown] = useState(VISIBLE_LINES);
  const [paused, setPaused] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (paused || !root || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer = 0;
    const observer = new IntersectionObserver(([entry]) => {
      window.clearInterval(timer);
      if (entry.isIntersecting) timer = window.setInterval(() => setShown((count) => count + 1), 1600);
    });
    observer.observe(root);
    return () => {
      observer.disconnect();
      window.clearInterval(timer);
    };
  }, [paused]);

  const steps = Array.from({ length: VISIBLE_LINES }, (_, index) => shown - VISIBLE_LINES + index);
  const total = (tag: AgentLogTag) =>
    Math.floor(shown / script.length) * script.filter((entry) => entry.tag === tag).length +
    script.slice(0, shown % script.length).filter((entry) => entry.tag === tag).length;

  return (
    <div ref={rootRef} className="surface-silver relative rounded-[32px_32px_12px_32px] p-2.5">
      <header className="flex items-center justify-between gap-3 pb-2.5 pl-4 pr-1 pt-0.5">
        <p className="flex items-center gap-3 text-[1rem] font-semibold tracking-[-0.02em]">
          <span aria-hidden className="agent-live-dot" />
          {agentAtWork.streamTitle}
        </p>
        <button
          type="button"
          onClick={() => setPaused((value) => !value)}
          aria-label={paused ? agentAtWork.playLabel : agentAtWork.pauseLabel}
          className="grid size-11 place-items-center rounded-full text-ink-secondary transition-colors hover:bg-white hover:text-ink motion-reduce:hidden"
        >
          {paused ? <Play aria-hidden className="size-4" /> : <Pause aria-hidden className="size-4" />}
        </button>
      </header>
      <ol className="console-screen flex h-[23.6rem] flex-col justify-end overflow-hidden rounded-[22px] px-4 py-4 font-mono sm:px-6">
        {steps.map((step, index) => {
          const entry = script[step % script.length];
          return (
            <li
              key={step}
              className="agent-line grid h-[2.4rem] shrink-0 grid-cols-[3.5rem_6.5rem_minmax(0,1fr)] items-center text-[0.875rem] max-sm:grid-cols-[5.5rem_minmax(0,1fr)]"
            >
              <span className="text-[0.75rem] tabular-nums text-ink-secondary max-sm:hidden">{clock(step)}</span>
              <span className={cn("font-semibold", tagTone[entry.tag])}>{log.tags[entry.tag]}</span>
              <span className="flex min-w-0 items-center gap-2">
                <span className="truncate">{entry.text}</span>
                {index === steps.length - 1 ? <span aria-hidden className="console-caret shrink-0" /> : null}
              </span>
            </li>
          );
        })}
      </ol>

      <footer className="flex flex-wrap gap-x-6 gap-y-1 px-4 pb-1.5 pt-3.5 text-[0.875rem] text-ink-secondary">
        {(["read", "check", "write"] as const).map((tag) => (
          <span key={tag}>
            {log.totals[tag]} <span className="font-semibold tabular-nums text-ink">{total(tag)}</span>
          </span>
        ))}
        <span className="ml-auto max-sm:hidden">{agentAtWork.governedLabel}</span>
      </footer>
    </div>
  );
}
