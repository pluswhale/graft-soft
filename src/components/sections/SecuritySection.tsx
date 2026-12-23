"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from "framer-motion";
import type { Dictionary } from "@/content/types";
import { casePath } from "@/content/cases";
import type { Locale } from "@/lib/i18n";
import { reveal } from "@/lib/motion";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { ACCENTS } from "@/components/visuals/mindmap/accents";
import { cn } from "@/lib/cn";
import {
  ArrowRight,
  ArrowUpRight,
  CircuitBoard,
  FileSignature,
  KeyRound,
  Rows3,
  ScrollText,
  ServerCog,
  UserCheck,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

const ITEM_ICONS: LucideIcon[] = [FileSignature, KeyRound, ServerCog, UserCheck];

type Mode = "api" | "local";
type Stage = "idle" | "agent" | "llm" | "log";
type LayerKey = "frame" | "systems" | "agent" | "llm" | "journal" | "outside" | "switch" | "banned";

/** Какая из 4 верхних колонок подсвечивает какие слои схемы. */
const HOVER_MAP: Record<number, LayerKey[]> = {
  0: ["frame"],
  1: ["agent"],
  2: ["llm", "switch"],
  3: ["systems", "banned"],
};

/** Базовый сдвиг слоёв по оси Z (px) — только когда включён 3D-режим. */
const DEPTH: Record<LayerKey, number> = {
  frame: 18,
  systems: 34,
  agent: 52,
  llm: 52,
  journal: 34,
  outside: 10,
  switch: 26,
  banned: 46,
};

const SPRING = { stiffness: 320, damping: 30 } as const;

/** Точка в координатах рамки контура (layout-величины, независимые от 3D-трансформаций). */
type WirePoint = { cx: number; top: number; bottom: number };

type WireGeom = {
  w: number;
  h: number;
  chip: WirePoint | null;
  agent: WirePoint | null;
  llm: WirePoint | null;
  journal: WirePoint | null;
  stacked: boolean;
};

/** Накопляет layout-смещения (offsetLeft/Top) до корня — не зависит от transform. */
function offsetWithin(el: HTMLElement, root: HTMLElement): { x: number; y: number } | null {
  let x = 0;
  let y = 0;
  let node: HTMLElement | null = el;
  while (node && node !== root) {
    x += node.offsetLeft;
    y += node.offsetTop;
    const parent: Element | null = node.offsetParent;
    if (!(parent instanceof HTMLElement)) return null;
    node = parent;
  }
  return node === root ? { x, y } : null;
}

/** Вертикальный провод со скруглённым отводом: (x1,y1) → колено на midY → (x2,y2). */
function elbowPath(x1: number, y1: number, x2: number, y2: number, r = 10) {
  const midY = (y1 + y2) / 2;
  const rr = Math.max(2, Math.min(r, Math.abs(x2 - x1) / 2, Math.abs(midY - y1), Math.abs(y2 - midY)));
  const dir = x2 >= x1 ? 1 : -1;
  return [
    `M ${x1.toFixed(1)} ${y1.toFixed(1)}`,
    `L ${x1.toFixed(1)} ${(midY - rr).toFixed(1)}`,
    `Q ${x1.toFixed(1)} ${midY.toFixed(1)} ${(x1 + dir * rr).toFixed(1)} ${midY.toFixed(1)}`,
    `L ${(x2 - dir * rr).toFixed(1)} ${midY.toFixed(1)}`,
    `Q ${x2.toFixed(1)} ${midY.toFixed(1)} ${x2.toFixed(1)} ${(midY + rr).toFixed(1)}`,
    `L ${x2.toFixed(1)} ${y2.toFixed(1)}`,
  ].join(" ");
}

/** Прямая вертикаль (мобильная стековая раскладка). */
function straightPath(x1: number, y1: number, x2: number, y2: number) {
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

function sameGeom(a: WireGeom, b: WireGeom) {
  const near = (p: WirePoint | null, q: WirePoint | null) =>
    p === q ||
    (p !== null &&
      q !== null &&
      Math.abs(p.cx - q.cx) < 0.6 &&
      Math.abs(p.top - q.top) < 0.6 &&
      Math.abs(p.bottom - q.bottom) < 0.6);
  return (
    a.w === b.w &&
    a.h === b.h &&
    a.stacked === b.stacked &&
    near(a.chip, b.chip) &&
    near(a.agent, b.agent) &&
    near(a.llm, b.llm) &&
    near(a.journal, b.journal)
  );
}

function CaseMarker({
  href,
  tag,
  title,
  tone,
  highlight,
  elevate,
}: {
  href: string;
  tag: string;
  title: string;
  tone: "primary" | "violet";
  highlight?: boolean;
  /** Сдвиг пилюли по Z в px (только когда включён 3D-режим). */
  elevate?: number;
}) {
  return (
    <Link
      href={href}
      data-cursor="button"
      style={elevate !== undefined ? { transform: `translateZ(${elevate.toFixed(1)}px)` } : undefined}
      className={cn(
        "mt-3 inline-flex w-fit items-center gap-1.5 rounded-full border px-3 py-1 text-[0.75rem] font-semibold transition-colors",
        tone === "primary"
          ? "border-primary/25 bg-surface text-primary hover:bg-primary hover:text-white"
          : "border-violet/30 bg-surface text-violet-ink hover:bg-violet hover:text-white",
        highlight && (tone === "primary" ? "ring-2 ring-primary/40" : "ring-2 ring-violet/40"),
      )}
    >
      <span aria-hidden className={cn("size-1.5 rounded-full", tone === "primary" ? "bg-primary" : "bg-violet")} />
      <span className="font-mono text-[0.6875rem] uppercase tracking-[0.08em]">{tag}</span>
      <span className="text-ink">{title}</span>
      <ArrowUpRight aria-hidden className="size-3.5" />
    </Link>
  );
}

type DiagramProps = {
  security: Dictionary["security"];
  locale: Locale;
  hovered: number | null;
};

/**
 * Схема «Контур»: лёгкий светлый 3D (CSS perspective + preserve-3d, наклон ±4°
 * за курсором через Framer Motion), переключатель «Прямой API / Локально»,
 * живой прогон запроса по клику на чипы систем и связка с 4 колонками сверху.
 * На touch-устройствах и при prefers-reduced-motion 3D и авто-прогоны отключаются.
 */
function Diagram({ security, locale, hovered }: DiagramProps) {
  const d = security.diagram;
  const reduceMotion = useReducedMotion();

  const [space3D, setSpace3D] = useState(false);
  const [touchCapable, setTouchCapable] = useState(false);
  const [mode, setMode] = useState<Mode>("api");
  const [stage, setStage] = useState<Stage>("idle");
  const [runningSystem, setRunningSystem] = useState<string | null>(null);
  const [logLine, setLogLine] = useState<string | null>(null);
  const [runId, setRunId] = useState(0);
  const [autoOn, setAutoOn] = useState(true);
  const [lastSystem, setLastSystem] = useState<string | null>(null);
  const [geom, setGeom] = useState<WireGeom | null>(null);
  const [panelDims, setPanelDims] = useState<{ w: number; h: number } | null>(null);
  const [persp, setPersp] = useState(1400);
  const autoIndex = useRef(0);
  const timers = useRef<number[]>([]);

  /* Рефы для измерения геометрии соединительных линий. */
  const frameRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const chipRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const agentRef = useRef<HTMLDivElement>(null);
  const llmRef = useRef<HTMLDivElement>(null);
  const journalRef = useRef<HTMLDivElement>(null);
  const focusSystem = runningSystem ?? lastSystem ?? d.systems[0] ?? "";

  /* 3D-наклон — по типу указателя, а не по ширине экрана: на любом ПК с мышью
     он работает при любом масштабе браузера и ширине окна. */
  useEffect(() => {
    const update = () => {
      const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
      const motionOk = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      setSpace3D(finePointer && motionOk);
      setTouchCapable(window.matchMedia("(pointer: coarse)").matches && motionOk);
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), []);

  const runRequest = useCallback((system: string, fromUser: boolean) => {
    if (fromUser) setAutoOn(false);
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
    setLastSystem(system);
    setRunningSystem(system);
    setRunId((n) => n + 1);
    setStage("agent");
    timers.current.push(window.setTimeout(() => setStage("llm"), 700));
    timers.current.push(
      window.setTimeout(() => {
        setStage("log");
        setLogLine(`${system} → agent · rbac_ok · 200`);
      }, 1300),
    );
    timers.current.push(
      window.setTimeout(() => {
        setStage("idle");
        setRunningSystem(null);
      }, 2200),
    );
  }, []);

  /* Автопрогон раз в 5 секунд — пока пользователь не кликнет сам. */
  useEffect(() => {
    if (!autoOn || reduceMotion) return;
    const id = window.setInterval(() => {
      runRequest(d.systems[autoIndex.current % d.systems.length], false);
      autoIndex.current += 1;
    }, 5000);
    return () => window.clearInterval(id);
  }, [autoOn, reduceMotion, d.systems, runRequest]);

  /* Геометрия проводов: layout-координаты чипа/карточек внутри рамки контура,
     плюс габариты панели — для адаптивной перспективы и амплитуд наклона. */
  const measure = useCallback(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const point = (el: HTMLElement | null): WirePoint | null => {
      if (!el) return null;
      const pos = offsetWithin(el, frame);
      if (!pos) return null;
      return { cx: pos.x + el.offsetWidth / 2, top: pos.y, bottom: pos.y + el.offsetHeight };
    };
    const next: WireGeom = {
      w: frame.clientWidth,
      h: frame.clientHeight,
      chip: point(chipRefs.current[focusSystem] ?? null),
      agent: point(agentRef.current),
      llm: point(llmRef.current),
      journal: point(journalRef.current),
      stacked: false,
    };
    if (next.llm && next.journal) {
      next.stacked = Math.abs(next.llm.cx - next.journal.cx) < 12 && next.journal.top > next.llm.bottom - 2;
    }
    setGeom((prev) => (prev && sameGeom(prev, next) ? prev : next));

    const panel = panelRef.current;
    if (panel) {
      const pw = panel.clientWidth;
      const ph = panel.clientHeight;
      setPanelDims((prev) => (prev && prev.w === pw && prev.h === ph ? prev : { w: pw, h: ph }));
      setPersp((prev) => {
        const nextPersp = Math.max(1200, Math.round(Math.max(pw, ph) * 1.4));
        return prev === nextPersp ? prev : nextPersp;
      });
    }
  }, [focusSystem]);

  const measureRef = useRef(measure);
  useEffect(() => {
    measureRef.current = measure;
  }, [measure]);

  useEffect(() => {
    measure();
  }, [measure]);

  useEffect(() => {
    const frame = frameRef.current;
    const panel = panelRef.current;
    if ((!frame && !panel) || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => measureRef.current());
    if (frame) ro.observe(frame);
    if (panel) ro.observe(panel);
    document.fonts?.ready.then(() => measureRef.current()).catch(() => {});
    return () => ro.disconnect();
  }, []);

  /* Наклон сцены за курсором и световой блик. На «вытянутой» карточке
     (крупный зум / узкое окно) горизонтальный наклон сохраняем, вертикальный
     и глубину слоёв уменьшаем, чтобы текст оставался чётким. */
  const tall = !!panelDims && panelDims.h > panelDims.w;
  const depthScale = tall ? 0.6 : 1;
  const ryAmp = 8; // ±4° по горизонтали — на всех масштабах ПК
  const rxAmp = tall ? 3.5 : 8; // ±1.75° по вертикали на вытянутой карточке

  const rawRx = useMotionValue(0);
  const rawRy = useMotionValue(0);
  const springRx = useSpring(rawRx, { stiffness: 90, damping: 16 });
  const springRy = useSpring(rawRy, { stiffness: 90, damping: 16 });
  const lightX = useMotionValue(50);
  const lightY = useMotionValue(30);
  const lightBg = useMotionTemplate`radial-gradient(460px circle at ${lightX}% ${lightY}%, rgb(49 94 251 / 0.09), transparent 72%)`;

  const onStagePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    if (event.pointerType === "touch") {
      /* Мягкий наклон ±2° при касании/перетаскивании пальцем. */
      if (!touchCapable) return;
      rawRy.set((px - 0.5) * 4);
      rawRx.set(0);
      lightX.set(px * 100);
      lightY.set(py * 100);
      return;
    }
    if (!space3D) return;
    rawRy.set((px - 0.5) * ryAmp);
    rawRx.set((0.5 - py) * rxAmp);
    lightX.set(px * 100);
    lightY.set(py * 100);
  };
  const resetStage = () => {
    rawRx.set(0);
    rawRy.set(0);
  };

  /* Слой схемы: глубина по Z (с адаптивным масштабом), подъём/приглушение
     при наведении на колонки. Рамку контура не приглушаем — она контейнер. */
  const layer = (key: LayerKey, ...extra: Array<string | false | null | undefined>) => {
    const lift = hovered !== null && (HOVER_MAP[hovered] ?? []).includes(key);
    const dim = hovered !== null && !lift && key !== "frame";
    const z = (DEPTH[key] + (lift ? 16 : 0)) * depthScale;
    return {
      "data-dim": dim ? "true" : undefined,
      className: cn("security-layer", space3D && "security-p3d", ...extra),
      style: space3D ? { transform: `translateZ(${z.toFixed(1)}px)` } : undefined,
    };
  };

  const llmRing =
    stage === "llm" || hovered === 2
      ? "ring-2 ring-violet/50"
      : mode === "local"
        ? "ring-2 ring-mint-ink/40"
        : "";
  const local = mode === "local";

  /* Пути соединительных линий в координатах рамки контура. */
  const topPath =
    geom?.chip && geom.agent
      ? elbowPath(geom.chip.cx, geom.chip.bottom, geom.agent.cx, geom.agent.top)
      : null;
  const bottomLeftPath =
    geom?.agent && geom.llm
      ? geom.stacked
        ? straightPath(geom.agent.cx, geom.agent.bottom, geom.llm.cx, geom.llm.top)
        : elbowPath(geom.agent.cx, geom.agent.bottom, geom.llm.cx, geom.llm.top)
      : null;
  const stackJournalPath =
    geom?.llm && geom.journal && geom.stacked
      ? straightPath(geom.llm.cx, geom.llm.bottom, geom.journal.cx, geom.journal.top)
      : null;
  const splitJournalPath =
    geom?.agent && geom.journal && !geom.stacked
      ? elbowPath(geom.agent.cx, geom.agent.bottom, geom.journal.cx, geom.journal.top)
      : null;

  /* Контактные точки-порты на стыках проводов и карточек. */
  const ports: Array<{ x: number; y: number; fill: string }> = [];
  if (geom?.chip) ports.push({ x: geom.chip.cx, y: geom.chip.bottom, fill: "#315efb" });
  if (geom?.agent) {
    ports.push({ x: geom.agent.cx, y: geom.agent.top, fill: "#315efb" });
    ports.push({ x: geom.agent.cx, y: geom.agent.bottom, fill: "#315efb" });
  }
  if (geom?.llm) {
    ports.push({ x: geom.llm.cx, y: geom.llm.top, fill: "#8067f7" });
    if (geom.stacked) ports.push({ x: geom.llm.cx, y: geom.llm.bottom, fill: "#8b96a8" });
  }
  if (geom?.journal) ports.push({ x: geom.journal.cx, y: geom.journal.top, fill: "#8b96a8" });

  const stageReveal = reveal(160);

  return (
    <div
      className="relative mt-16 security-perspective"
      onPointerMove={onStagePointerMove}
      onPointerLeave={resetStage}
      onPointerUp={resetStage}
      onPointerCancel={resetStage}
      {...stageReveal}
      style={{ ...stageReveal.style, perspective: space3D ? `${persp}px` : undefined }}
    >
      <motion.div
        ref={panelRef}
        className="relative security-p3d security-dots rounded-[24px] border border-border bg-surface-muted p-6 sm:p-8"
        style={space3D ? { rotateX: springRx, rotateY: springRy, transformStyle: "preserve-3d" } : undefined}
      >
        {space3D ? (
          <motion.div
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-[24px]"
            style={{ backgroundImage: lightBg }}
          />
        ) : null}

        {/* Шапка панели: подпись + переключатель режима развёртывания */}
        <div className="relative flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <p className="flex items-center gap-3 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-ink-secondary">
            <Rows3 aria-hidden className="size-4 text-primary" />
            {d.label}
          </p>
          <div {...layer("switch")}>
            <div className="flex rounded-full border border-border bg-surface p-1 shadow-[0_2px_8px_-4px_rgb(19_27_46/0.2)]">
              {(["api", "local"] as Mode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  aria-pressed={mode === m}
                  data-cursor="button"
                  className={cn(
                    "relative rounded-full px-3 py-1 text-[0.75rem] font-semibold transition-colors",
                    mode === m ? "text-primary" : "text-ink-secondary hover:text-ink",
                  )}
                >
                  {mode === m ? (
                    <motion.span
                      layoutId="security-mode-pill"
                      className="absolute inset-0 rounded-full bg-primary-soft ring-1 ring-primary/30"
                      transition={{ type: "spring", ...SPRING }}
                    />
                  ) : null}
                  <span className="relative">{d.modes[m]}</span>
                </button>
              ))}
            </div>
          </div>
          <p className="text-[0.8125rem] text-ink-muted">{d.meta}</p>
        </div>

        <div className="relative mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_248px] lg:gap-8">
          {/* Контур: ваши системы → агент → LLM/журнал */}
          <div
            ref={frameRef}
            {...layer(
              "frame",
              "relative rounded-2xl border bg-surface p-5 transition-colors sm:p-6",
              local ? "border-solid border-mint-ink/50" : "border-dashed border-border-strong",
              hovered === 0 && "ring-2 ring-primary/35",
            )}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
              <p className="flex items-center gap-2.5 text-[0.9375rem] font-bold tracking-[-0.01em] text-ink">
                <span
                  aria-hidden
                  className={cn("size-2 rounded-full transition-colors", local ? "bg-mint-ink" : "bg-primary")}
                />
                {d.contour}
              </p>
              <div className="flex items-center gap-3">
                <AnimatePresence>
                  {local ? (
                    <motion.span
                      initial={{ opacity: 0, scale: 0.85 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.85 }}
                      transition={{ duration: 0.25 }}
                      className="inline-flex items-center gap-1.5 rounded-full border border-mint-ink/30 bg-mint/20 px-2.5 py-0.5 font-mono text-[0.6875rem] font-semibold text-mint-ink"
                    >
                      <span aria-hidden className="size-1.5 rounded-full bg-mint-ink" />
                      {d.zeroCalls}
                    </motion.span>
                  ) : null}
                </AnimatePresence>
                <p className="font-mono text-[0.6875rem] text-ink-muted">{d.contourCaption}</p>
              </div>
            </div>

            {/* Чипы систем — клик запускает живой прогон запроса */}
            <div {...layer("systems", "mt-5")}>
              <p className="font-mono text-[0.6875rem] uppercase tracking-[0.1em] text-ink-muted">{d.systemsLabel}</p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {d.systems.map((system) => {
                  const active = runningSystem === system && stage !== "idle";
                  return (
                    <li key={system}>
                      <button
                        type="button"
                        ref={(el) => {
                          chipRefs.current[system] = el;
                        }}
                        onClick={() => runRequest(system, true)}
                        aria-label={`${d.runLabel}: ${system}`}
                        data-cursor="button"
                        className={cn(
                          "rounded-full border px-3 py-1 text-[0.8125rem] font-medium transition-all",
                          active
                            ? "border-primary/40 bg-primary-soft text-primary ring-2 ring-primary/30"
                            : "border-border bg-surface-muted text-ink-secondary hover:border-primary/40 hover:text-primary",
                          hovered === 3 && "border-primary/40 text-primary",
                        )}
                      >
                        {system}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* зазор под провод «чип → агент» (линию рисует SVG-оверлей) */}
            <div aria-hidden className="h-7" />

            {/* ИИ-агент */}
            <div {...layer("agent")}>
              <div
                ref={agentRef}
                className={cn(
                  "rounded-2xl border border-primary/30 bg-primary-soft px-4 py-3 transition-shadow",
                  space3D && "security-card-3d",
                  (stage === "agent" || hovered === 1) && "ring-2 ring-primary/50",
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                  <span className="flex flex-wrap items-center gap-2 text-[0.9375rem] font-bold tracking-[-0.01em] text-ink">
                    <CircuitBoard aria-hidden className="size-4 shrink-0 text-primary" strokeWidth={1.75} />
                    {d.agent}
                    <AnimatePresence>
                      {stage === "agent" ? (
                        <motion.span
                          initial={{ opacity: 0, x: -4 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.2 }}
                          className="inline-flex items-center rounded-md bg-mint/25 px-2 py-0.5 font-mono text-[0.6875rem] font-semibold text-mint-ink"
                        >
                          {d.rbacOk}
                        </motion.span>
                      ) : null}
                    </AnimatePresence>
                  </span>
                  <span className="font-mono text-[0.6875rem] text-ink-muted">{d.agentNote}</span>
                </div>
                {security.cases[0] ? (
                  <CaseMarker
                    href={casePath(locale, security.cases[0].slug)}
                    tag={d.caseTag}
                    title={security.cases[0].title}
                    tone="primary"
                    highlight={hovered === 1}
                    elevate={space3D ? 18 * depthScale : undefined}
                  />
                ) : null}
              </div>
            </div>

            {/* зазор под разветвление «агент → LLM / Журнал» (линии рисует SVG-оверлей) */}
            <div aria-hidden className="h-7" />

            <div className="grid gap-3 sm:grid-cols-2">
              {/* LLM: облачная по прямому API или локальная */}
              <div {...layer("llm")}>
                <div
                  ref={llmRef}
                  className={cn(
                    "rounded-2xl border px-4 py-3 transition-all",
                    local ? "border-mint-ink/40 bg-mint/15" : "border-violet/30 bg-violet/10",
                    llmRing,
                    space3D && "security-card-3d",
                  )}
                >
                  <span
                    className={cn(
                      "flex flex-wrap items-center gap-2 text-[0.9375rem] font-bold tracking-[-0.01em]",
                      local ? "text-mint-ink" : "text-violet-ink",
                    )}
                  >
                    <ServerCog aria-hidden className="size-4 shrink-0" strokeWidth={1.75} />
                    {d.llm}
                    <AnimatePresence>
                      {local ? (
                        <motion.span
                          initial={{ opacity: 0, scale: 0.85 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.85 }}
                          transition={{ duration: 0.25 }}
                          className="inline-flex items-center rounded-md bg-mint-ink px-2 py-0.5 font-mono text-[0.6875rem] font-semibold text-white"
                        >
                          {d.localBadge}
                        </motion.span>
                      ) : null}
                    </AnimatePresence>
                    <AnimatePresence>
                      {stage === "llm" ? (
                        <motion.span
                          initial={{ opacity: 0, x: -4 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.2 }}
                          className="inline-flex items-center rounded-md bg-violet/20 px-2 py-0.5 font-mono text-[0.6875rem] font-semibold text-violet-ink"
                        >
                          {d.stepContext}
                        </motion.span>
                      ) : null}
                    </AnimatePresence>
                  </span>
                  <p className="mt-1 text-[0.75rem] leading-snug text-ink-secondary">{d.llmNote}</p>
                  {security.cases[1] ? (
                    <CaseMarker
                      href={casePath(locale, security.cases[1].slug)}
                      tag={d.caseTag}
                      title={security.cases[1].title}
                      tone="violet"
                      highlight={hovered === 2}
                      elevate={space3D ? 18 * depthScale : undefined}
                    />
                  ) : null}
                </div>
              </div>

              {/* Журнал действий */}
              <div {...layer("journal")}>
                <div
                  ref={journalRef}
                  className={cn(
                    "rounded-2xl border border-border bg-surface-muted px-4 py-3",
                    space3D && "security-card-3d",
                    stage === "log" && "ring-2 ring-primary/40",
                  )}
                >
                  <span className="flex items-center gap-2.5 text-[0.9375rem] font-bold tracking-[-0.01em] text-ink">
                    <ScrollText aria-hidden className="size-4 shrink-0 text-ink-secondary" strokeWidth={1.75} />
                    {d.journal}
                  </span>
                  <p className="mt-1 text-[0.75rem] leading-snug text-ink-secondary">{d.journalNote}</p>
                  <p
                    aria-live="polite"
                    className="mt-2 overflow-hidden rounded-lg border border-border bg-surface px-2.5 py-1.5 font-mono text-[0.6875rem] text-ink-secondary"
                  >
                    <AnimatePresence mode="popLayout" initial={false}>
                      <motion.span
                        key={logLine ?? "idle"}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.25 }}
                        className="block truncate"
                      >
                        {logLine ?? d.logIdle}
                      </motion.span>
                    </AnimatePresence>
                  </p>
                </div>
              </div>
            </div>

            {/* Соединительные линии: активный чип → агент, агент → LLM/Журнал.
                SVG поднят над карточками по Z, чтобы порты стыковались с их гранями. */}
            {geom ? (
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0"
                style={space3D ? { transform: `translateZ(${(56 * depthScale).toFixed(1)}px)` } : undefined}
              >
                <svg
                  width={geom.w}
                  height={geom.h}
                  viewBox={`0 0 ${geom.w} ${geom.h}`}
                  className="absolute left-0 top-0 overflow-visible"
                >
                  {topPath ? (
                    <motion.path
                      initial={false}
                      animate={{ d: topPath }}
                      transition={{ type: "spring", stiffness: 140, damping: 22 }}
                      fill="none"
                      stroke="var(--color-border-strong)"
                      strokeWidth={1.5}
                    />
                  ) : null}
                  {bottomLeftPath ? (
                    <motion.path
                      initial={false}
                      animate={{ d: bottomLeftPath }}
                      transition={{ type: "spring", stiffness: 140, damping: 22 }}
                      fill="none"
                      stroke="var(--color-border-strong)"
                      strokeWidth={1.5}
                    />
                  ) : null}
                  {stackJournalPath ? (
                    <motion.path
                      initial={false}
                      animate={{ d: stackJournalPath }}
                      transition={{ type: "spring", stiffness: 140, damping: 22 }}
                      fill="none"
                      stroke="var(--color-border-strong)"
                      strokeWidth={1.5}
                    />
                  ) : null}
                  {splitJournalPath ? (
                    <motion.path
                      initial={false}
                      animate={{ d: splitJournalPath }}
                      transition={{ type: "spring", stiffness: 140, damping: 22 }}
                      fill="none"
                      stroke="var(--color-border-strong)"
                      strokeWidth={1.5}
                    />
                  ) : null}

                  {/* импульсы прогона запроса */}
                  {!reduceMotion && topPath && stage === "agent" ? (
                    <circle
                      key={`top-${runId}`}
                      r={3}
                      fill="#315efb"
                      style={{ filter: "drop-shadow(0 0 4px rgb(49 94 251 / 0.85))" }}
                    >
                      <animateMotion dur="0.6s" path={topPath} fill="freeze" />
                    </circle>
                  ) : null}
                  {!reduceMotion && bottomLeftPath && stage === "llm" ? (
                    <circle
                      key={`llm-${runId}`}
                      r={3}
                      fill="#8067f7"
                      style={{ filter: "drop-shadow(0 0 4px rgb(128 103 247 / 0.85))" }}
                    >
                      <animateMotion dur="0.55s" path={bottomLeftPath} fill="freeze" />
                    </circle>
                  ) : null}
                  {!reduceMotion && (stackJournalPath ?? splitJournalPath) && stage === "log" ? (
                    <circle
                      key={`log-${runId}`}
                      r={3}
                      fill="#315efb"
                      style={{ filter: "drop-shadow(0 0 4px rgb(49 94 251 / 0.85))" }}
                    >
                      <animateMotion dur="0.55s" path={stackJournalPath ?? splitJournalPath ?? ""} fill="freeze" />
                    </circle>
                  ) : null}

                  {/* контактные порты 4–5px на входах/выходах карточек */}
                  {ports.map((port, index) => (
                    <circle key={`port-${index}`} cx={port.x} cy={port.y} r={2.25} fill={port.fill} stroke="#fff" strokeWidth={1} />
                  ))}
                </svg>
              </div>
            ) : null}
          </div>

          {/* Снаружи контура: внешний API */}
          <aside
            {...layer(
              "outside",
              "flex flex-col gap-3 rounded-2xl border border-dashed border-border-strong/70 p-5 transition-opacity",
              local && "opacity-60 saturate-50",
            )}
          >
            <p className="font-mono text-[0.6875rem] uppercase tracking-[0.12em] text-ink-muted">{d.outside}</p>
            <AnimatePresence>
              {local ? null : (
                <motion.div
                  key="transit"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.3 }}
                  className="overflow-hidden"
                >
                  <div aria-hidden className="flex items-center gap-2">
                    <span className="size-2 shrink-0 rounded-full bg-primary" />
                    <span className="relative h-px flex-1 bg-border-strong">
                      <span className="contour-packet-x absolute top-1/2 left-0 size-1.5 -translate-y-1/2 rounded-full bg-primary shadow-[0_0_8px_rgb(49_94_251/0.8)]" />
                    </span>
                    <ArrowRight className="size-3.5 shrink-0 text-primary" />
                  </div>
                  <p className="mt-2 font-mono text-[0.6875rem] text-ink-muted">{d.transitNote}</p>
                </motion.div>
              )}
            </AnimatePresence>
            <p className="text-[0.875rem] leading-relaxed text-ink-secondary">{d.outsideNote}</p>
            <span
              {...layer(
                "banned",
                "mt-auto inline-flex w-fit items-center rounded-full border border-border bg-surface px-3 py-1 text-[0.75rem] text-ink-muted line-through decoration-rose-500/80 decoration-2",
                hovered === 3 && "ring-2 ring-rose-400/50",
              )}
              aria-hidden
            >
              {d.outsideBanned}
            </span>
          </aside>
        </div>

        <dl className="relative mt-8 grid gap-6 border-t border-border pt-6 sm:grid-cols-3 sm:gap-8">
          {security.facts.map((fact) => (
            <div key={fact.key}>
              <dt className="text-[0.8125rem] text-ink-secondary">{fact.key}</dt>
              <dd className="mt-1 text-[0.9375rem] font-semibold text-ink">{fact.value}</dd>
            </div>
          ))}
        </dl>

        <div className="relative mt-6 border-t border-border pt-4">
          <a
            href={`/${locale}#contact`}
            data-cursor="button"
            className="inline-flex items-center gap-2 border-b border-ink/40 pb-0.5 text-[0.9375rem] font-semibold text-ink transition-colors hover:border-primary hover:text-primary"
          >
            {security.archLink}
            <ArrowRight aria-hidden className="size-4" />
          </a>
        </div>
      </motion.div>
    </div>
  );
}

type SecuritySectionProps = {
  security: Dictionary["security"];
  locale: Locale;
};

/**
 * 21_Security_Compliance (Шаг 16) — 4 колонки с развёрнутыми описаниями,
 * интерактивная 3D-схема «Контур» с кейсами и карточкой развёртывания.
 */
export function SecuritySection({ security, locale }: SecuritySectionProps) {
  const [hovered, setHovered] = useState<number | null>(null);

  return (
    <section
      id="security"
      aria-labelledby="security-title"
      className="section-space overflow-x-clip bg-surface"
    >
      <Container>
        <SectionHeading id="security-title" eyebrow={security.eyebrow} title={security.title} lead={security.lead} />
        <a
          href={`/${locale}#contact`}
          data-cursor="button"
          className="mt-6 inline-flex items-center gap-2 font-semibold text-primary transition-colors hover:text-primary-hover"
          {...reveal(240)}
        >
          {security.trustLink}
          <ArrowRight aria-hidden className="size-4" />
        </a>

        <ul className="mt-16 grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-4" onMouseLeave={() => setHovered(null)}>
          {security.items.map((item, index) => {
            const accent = ACCENTS[item.accent];
            const Icon = ITEM_ICONS[index % ITEM_ICONS.length];
            return (
              <li
                key={item.title}
                className="border-t-2 border-ink/80 pt-6"
                onMouseEnter={() => setHovered(index)}
                onMouseLeave={() => setHovered(null)}
                {...reveal(index * 80)}
              >
                <span aria-hidden className={cn("grid size-10 place-items-center rounded-xl border", accent.chip)}>
                  <Icon className="size-5" strokeWidth={1.75} />
                </span>
                <h3 className="mt-4 text-[1.0625rem] font-bold tracking-[-0.015em] text-ink">{item.title}</h3>
                <p className="mt-2 text-[0.875rem] leading-relaxed text-ink-secondary">{item.note}</p>
              </li>
            );
          })}
        </ul>

        <Diagram security={security} locale={locale} hovered={hovered} />
      </Container>
    </section>
  );
}
