"use client";

import { useEffect, useRef, useState } from "react";
import type { Dictionary } from "@/content/types";
import { cn } from "@/lib/cn";

type AgentStreamProps = {
  agentAtWork: Dictionary["agentAtWork"];
};

type StreamLine = {
  id: number;
  time: string;
  tag: string;
  text: string;
};

const TAG_COLORS: Record<string, string> = {
  ATTACH: "text-sky-300",
  READ: "text-mint",
  REASON: "text-violet-300",
  RUN: "text-violet-300",
  VERIFY: "text-amber-300",
  COMMIT: "text-primary",
  GATE: "text-amber-300",
};

function buildScript(agentAtWork: Dictionary["agentAtWork"]): Array<{ tag: string; text: string }> {
  const lines: Array<{ tag: string; text: string }> = [
    { tag: "ATTACH", text: `${agentAtWork.promptApp}: ${agentAtWork.promptText.slice(0, 48)}…` },
  ];
  for (const row of agentAtWork.rows) {
    lines.push({ tag: "READ", text: `${row.kind} — ${row.name}` });
    lines.push({ tag: "REASON", text: `${row.kind}: правило применено, объём в допуске` });
    lines.push({ tag: "VERIFY", text: `${row.name} — сверка с журналом` });
    lines.push({ tag: "COMMIT", text: `${row.kind} → ${row.status}` });
  }
  lines.push({ tag: "GATE", text: agentAtWork.governedLabel + " · шаг за пределы допуска передаётся человеку" });
  return lines;
}

const formatClock = (ms: number) => {
  const total = Math.floor(ms / 1000);
  const h = String(Math.floor(total / 3600) % 24).padStart(2, "0");
  const m = String(Math.floor(total / 60) % 60).padStart(2, "0");
  const s = String(total % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
};

/**
 * «Терминал запуска агента» — живой поток событий:
 * строки дописываются по таймеру, окно автопрокручивается, есть пауза.
 */
export function AgentStream({ agentAtWork }: AgentStreamProps) {
  const [lines, setLines] = useState<StreamLine[]>([]);
  const [paused, setPaused] = useState(false);
  const [counter, setCounter] = useState({ reads: 0, writes: 0, verify: 0 });
  const scriptRef = useRef(buildScript(agentAtWork));
  const stepRef = useRef(0);
  const startRef = useRef(0);
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (paused) return;
    let interval = 0;
    let elapsed = 0;
    if (startRef.current === 0) startRef.current = Date.now();

    const push = () => {
      const script = scriptRef.current;
      const step = stepRef.current % script.length;
      const entry = script[step];
      stepRef.current += 1;
      elapsed += 900 + Math.random() * 700;
      const tag = entry.tag;
      setCounter((prev) => ({
        reads: prev.reads + (tag === "READ" || tag === "ATTACH" ? 1 : 0),
        writes: prev.writes + (tag === "COMMIT" ? 1 : 0),
        verify: prev.verify + (tag === "VERIFY" ? 1 : 0),
      }));
      setLines((prev) => {
        const next = [...prev, { id: Date.now() + step, time: formatClock(elapsed), tag, text: entry.text }];
        return next.length > 9 ? next.slice(next.length - 9) : next;
      });
    };

    push();
    interval = window.setInterval(push, 1400);
    return () => window.clearInterval(interval);
  }, [paused]);

  useEffect(() => {
    const body = bodyRef.current;
    if (body) body.scrollTop = body.scrollHeight;
  }, [lines]);

  return (
    <div className="agent-stream overflow-hidden rounded-3xl border border-white/10 bg-black/50 shadow-float">
      <header className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5">
        <div className="flex items-center gap-3">
          <span aria-hidden className="flex gap-1.5">
            <span className="size-2.5 rounded-full bg-white/20" />
            <span className="size-2.5 rounded-full bg-white/20" />
            <span className="size-2.5 rounded-full bg-white/20" />
          </span>
          <p className="font-mono text-[0.75rem] tracking-[0.06em] text-white/70">{agentAtWork.streamTitle}</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1.5 font-mono text-[0.625rem] uppercase tracking-[0.12em] text-mint">
            <span aria-hidden className="agent-live-dot" />
            {agentAtWork.governedLabel}
          </span>
          <button
            type="button"
            onClick={() => setPaused((value) => !value)}
            className="rounded-full border border-white/15 px-3 py-1 font-mono text-[0.625rem] uppercase tracking-[0.12em] text-white/70 transition-colors hover:border-white/50 hover:text-white"
          >
            {paused ? agentAtWork.playLabel : agentAtWork.pauseLabel}
          </button>
        </div>
      </header>

      <div ref={bodyRef} className="agent-stream-body h-[19rem] overflow-y-auto px-5 py-4" aria-live="polite">
        {lines.map((line) => (
          <p key={line.id} className="agent-line flex items-baseline gap-3 font-mono text-[0.75rem] leading-relaxed">
            <span className="shrink-0 text-white/35">{line.time}</span>
            <span className={cn("w-14 shrink-0 font-semibold uppercase", TAG_COLORS[line.tag] ?? "text-white/70")}>
              {line.tag}
            </span>
            <span className="min-w-0 flex-1 truncate text-white/80">{line.text}</span>
          </p>
        ))}
        {lines.length === 0 ? <p className="font-mono text-[0.75rem] text-white/35">…</p> : null}
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-t border-white/10 px-5 py-3 font-mono text-[0.625rem] uppercase tracking-[0.12em] text-white/45">
        <span>gov.read {counter.reads}</span>
        <span>gov.write {counter.writes}</span>
        <span>verify {counter.verify}</span>
        <span className="text-mint/80">журнал 100%</span>
      </footer>
    </div>
  );
}
