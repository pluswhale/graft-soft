"use client";

import { Minus, Plus, Scan } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Button } from "@/components/ui/button";
import { CELL, ownerAt } from "@/lib/plan/grid";
import type { OpeningInfo, Plan, Point, RoomType, Wall } from "@/lib/plan/types";
import { cn } from "@/lib/utils";
import { FurnitureShape } from "./furniture-shape";
import { deriveWithLabels, lerp, type Derived, type TweenFrame } from "./use-plan-tween";

export const ROOM_FILL: Record<RoomType, string> = {
  living: "#eef2ff",
  kitchen: "#fff6ea",
  kitchen_living: "#f1f3ff",
  bedroom: "#f5f2ff",
  bathroom: "#eaf7fb",
  hallway: "#f6f7f9",
  study: "#effaf3",
  storage: "#f7f6f3",
};

const WALL_FILL = { exterior: "#252c3d", loadBearing: "#3a4257", partition: "#8a93a6" };
const ACCENT = "#4f5bd5";
const MARGIN = 70;

interface Props {
  frame: TweenFrame;
  before: Plan | null;
  focus: { ids: string[]; at: number };
  changedWalls: Set<string>;
  interactive: boolean;
  compact?: boolean;
  onWallDrop?: (wallId: string, offset: number) => void;
  onFurnitureDrop?: (id: string, dx: number, dy: number) => void;
  onFurnitureRotate?: (id: string) => void;
}

function wallColor(w: Wall) {
  return w.exterior ? WALL_FILL.exterior : w.loadBearing ? WALL_FILL.loadBearing : WALL_FILL.partition;
}

function interpWall(w: Wall, from: Derived | null, t: number): Wall & { opacity: number } {
  const prev = from?.walls.find((x) => x.id === w.id);
  if (!from || t >= 1) return { ...w, opacity: 1 };
  if (prev && prev.axis === w.axis) {
    return { ...w, line: lerp(prev.line, w.line, t), start: lerp(prev.start, w.start, t), end: lerp(prev.end, w.end, t), opacity: 1 };
  }
  const mid = (w.start + w.end) / 2;
  return { ...w, start: lerp(mid, w.start, t), end: lerp(mid, w.end, t), opacity: t };
}

function wallRect(w: Wall, extend = true) {
  const t = w.thickness / 2;
  const e = extend ? t : 0;
  const len = Math.max(0, w.end - w.start + 2 * e);
  return w.axis === "h"
    ? { x: w.start - e, y: w.line - t, width: len, height: w.thickness }
    : { x: w.line - t, y: w.start - e, width: w.thickness, height: len };
}

function wallPieces(w: Wall, openings: OpeningInfo[]): Wall[] {
  const gaps = openings
    .filter((o) => o.type !== "window")
    .map((o) => [(o.axis === "h" ? o.x : o.y) - o.width / 2, (o.axis === "h" ? o.x : o.y) + o.width / 2] as const)
    .filter(([s, e]) => s > w.start - 1 && e < w.end + 1)
    .sort((a, b) => a[0] - b[0]);
  if (!gaps.length) return [w];
  const pieces: Wall[] = [];
  let cursor = w.start;
  for (const [s, e] of gaps) {
    if (s > cursor) pieces.push({ ...w, start: cursor, end: s });
    cursor = e;
  }
  if (cursor < w.end) pieces.push({ ...w, start: cursor, end: w.end });
  return pieces;
}

function polygonPath(points: Point[]) {
  return points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ") + " Z";
}

function Door({ o, d }: { o: OpeningInfo; d: Derived }) {
  const into =
    o.type === "entrance"
      ? o.rooms[0]
      : (o.rooms.find((id) => d.rooms.find((r) => r.id === id)?.type !== "hallway") ?? o.rooms[1] ?? o.rooms[0]);
  const index = d.grid.ids.indexOf(into);
  const c = o.axis === "h" ? o.x : o.y;
  const line = o.axis === "h" ? o.y : o.x;
  const s = Math.floor(c / CELL);
  const l = Math.round(line / CELL);
  const before = o.axis === "h" ? ownerAt(d.grid, s, l - 1) : ownerAt(d.grid, l - 1, s);
  const dir = before === index ? -1 : 1;
  const wall = d.walls.find((w) => w.id === o.wallId);
  const t = (wall?.thickness ?? 10) / 2;
  const hinge = c - o.width / 2;
  const r = o.width - 4;
  const p = (along: number, across: number): [number, number] => (o.axis === "h" ? [along, line + across] : [line + across, along]);
  const [hx, hy] = p(hinge + 2, dir * t);
  const [lx, ly] = p(hinge + 2, dir * (t + r));
  const [ex, ey] = p(hinge + 2 + r, dir * t);
  const sweep = (o.axis === "h") === dir > 0 ? 1 : 0;
  return (
    <g className="pointer-events-none">
      <path d={`M ${lx} ${ly} A ${r} ${r} 0 0 ${sweep} ${ex} ${ey}`} fill="none" stroke="#a3abbc" strokeWidth={1} strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
      <line x1={hx} y1={hy} x2={lx} y2={ly} stroke="#4b5468" strokeWidth={2.2} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </g>
  );
}

function Window({ o, wall }: { o: OpeningInfo; wall?: Wall }) {
  const t = wall?.thickness ?? 25;
  const r = o.axis === "h" ? { x: o.x - o.width / 2, y: o.y - t / 2, width: o.width, height: t } : { x: o.x - t / 2, y: o.y - o.width / 2, width: t, height: o.width };
  return (
    <g className="pointer-events-none">
      <rect {...r} fill="#f4f8ff" stroke="#5b6478" strokeWidth={1} vectorEffect="non-scaling-stroke" />
      {o.axis === "h" ? (
        <line x1={r.x} x2={r.x + r.width} y1={o.y} y2={o.y} stroke="#7aa2e8" strokeWidth={1.6} vectorEffect="non-scaling-stroke" />
      ) : (
        <line y1={r.y} y2={r.y + r.height} x1={o.x} x2={o.x} stroke="#7aa2e8" strokeWidth={1.6} vectorEffect="non-scaling-stroke" />
      )}
    </g>
  );
}

function Dimension({ a, b, offset, label }: { a: Point; b: Point; offset: Point; label: string }) {
  const [ax, ay] = [a[0] + offset[0], a[1] + offset[1]];
  const [bx, by] = [b[0] + offset[0], b[1] + offset[1]];
  const mx = (ax + bx) / 2;
  const my = (ay + by) / 2;
  const vertical = Math.abs(ax - bx) < 1;
  return (
    <g className="pointer-events-none animate-in fade-in duration-150">
      <line x1={ax} y1={ay} x2={bx} y2={by} stroke={ACCENT} strokeWidth={1.2} vectorEffect="non-scaling-stroke" />
      {[
        [ax, ay],
        [bx, by],
      ].map(([x, y], i) => (
        <line key={i} x1={vertical ? x - 7 : x} x2={vertical ? x + 7 : x} y1={vertical ? y : y - 7} y2={vertical ? y : y + 7} stroke={ACCENT} strokeWidth={1.2} vectorEffect="non-scaling-stroke" />
      ))}
      <g transform={`translate(${mx} ${my})${vertical ? " rotate(-90)" : ""}`}>
        <rect x={-34} y={-12} width={68} height={24} rx={12} fill={ACCENT} />
        <text textAnchor="middle" dominantBaseline="central" fontSize={14} fill="white" className="font-mono" fontWeight={500}>
          {label}
        </text>
      </g>
    </g>
  );
}

interface View {
  k: number;
  x: number;
  y: number;
}

export function Plan2D({ frame, before, focus, changedWalls, interactive, compact, onWallDrop, onFurnitureDrop, onFurnitureRotate }: Props) {
  const { to, from, t } = frame;
  const plan = to.plan;
  const svgRef = useRef<SVGSVGElement>(null);
  const viewRef = useRef<SVGGElement>(null);
  const view = useRef<View>({ k: 1, x: 0, y: 0 });
  const drag = useRef<
    | { kind: "pan"; sx: number; sy: number; vx: number; vy: number }
    | { kind: "wall"; id: string; axis: "h" | "v"; start: Point; el: SVGGElement; offset: number }
    | { kind: "furniture"; id: string; start: Point; el: SVGGElement; dx: number; dy: number }
    | null
  >(null);
  const labelRef = useRef<SVGGElement>(null);
  const labelText = useRef<SVGTextElement>(null);
  const [hover, setHover] = useState<{ kind: "room" | "wall"; id: string } | null>(null);
  const [glow, setGlow] = useState(0);
  const [dragging, setDragging] = useState(false);

  const vb = `${-MARGIN} ${-MARGIN} ${plan.width + MARGIN * 2} ${plan.height + MARGIN * 2}`;
  const beforeDerived = useMemo(() => (before ? deriveWithLabels(before) : null), [before]);

  useEffect(() => {
    if (!focus.at) return;
    let raf = 0;
    const tick = () => {
      const age = Date.now() - focus.at;
      setGlow(Math.max(0, 1 - age / 3200));
      if (age < 3200) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [focus.at]);

  const applyView = useCallback(() => {
    const v = view.current;
    viewRef.current?.setAttribute("transform", `translate(${v.x} ${v.y}) scale(${v.k})`);
  }, []);

  const toLocal = useCallback((clientX: number, clientY: number): Point => {
    const g = viewRef.current;
    const svg = svgRef.current;
    if (!g || !svg) return [0, 0];
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const m = g.getScreenCTM();
    if (!m) return [0, 0];
    const p = pt.matrixTransform(m.inverse());
    return [p.x, p.y];
  }, []);

  const toRoot = useCallback((clientX: number, clientY: number): Point => {
    const svg = svgRef.current;
    if (!svg) return [0, 0];
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const m = svg.getScreenCTM();
    if (!m) return [0, 0];
    const p = pt.matrixTransform(m.inverse());
    return [p.x, p.y];
  }, []);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const [px, py] = toRoot(e.clientX, e.clientY);
      const v = view.current;
      const k = Math.min(4, Math.max(0.6, v.k * Math.exp(-e.deltaY * 0.0015)));
      v.x = px - ((px - v.x) * k) / v.k;
      v.y = py - ((py - v.y) * k) / v.k;
      v.k = k;
      applyView();
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, [applyView, toRoot]);

  const zoomBy = (factor: number) => {
    const v = view.current;
    const cx = plan.width / 2;
    const cy = plan.height / 2;
    const k = Math.min(4, Math.max(0.6, v.k * factor));
    v.x = cx - ((cx - v.x) * k) / v.k;
    v.y = cy - ((cy - v.y) * k) / v.k;
    v.k = k;
    viewRef.current?.style.setProperty("transition", "transform 200ms ease");
    applyView();
    setTimeout(() => viewRef.current?.style.removeProperty("transition"), 220);
  };
  const fit = () => {
    view.current = { k: 1, x: 0, y: 0 };
    viewRef.current?.style.setProperty("transition", "transform 250ms ease");
    applyView();
    setTimeout(() => viewRef.current?.style.removeProperty("transition"), 270);
  };

  const showLabel = (p: Point, text: string, ok = true) => {
    const g = labelRef.current;
    if (!g || !labelText.current) return;
    g.setAttribute("transform", `translate(${p[0]} ${p[1] - 34})`);
    g.style.display = "";
    labelText.current.textContent = text;
    g.querySelector("rect")?.setAttribute("fill", ok ? ACCENT : "#c2410c");
  };
  const hideLabel = () => {
    if (labelRef.current) labelRef.current.style.display = "none";
  };

  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    const target = e.target as Element;
    const wallEl = target.closest<SVGGElement>("[data-wall]");
    const furnEl = target.closest<SVGGElement>("[data-furniture]");
    if (interactive && wallEl && wallEl.dataset.movable === "1") {
      drag.current = { kind: "wall", id: wallEl.dataset.wall!, axis: wallEl.dataset.axis as "h" | "v", start: toLocal(e.clientX, e.clientY), el: wallEl, offset: 0 };
    } else if (interactive && furnEl) {
      drag.current = { kind: "furniture", id: furnEl.dataset.furniture!, start: toLocal(e.clientX, e.clientY), el: furnEl, dx: 0, dy: 0 };
      furnEl.classList.add("dragging");
    } else {
      const [x, y] = toRoot(e.clientX, e.clientY);
      drag.current = { kind: "pan", sx: x, sy: y, vx: view.current.x, vy: view.current.y };
    }
    if (drag.current.kind !== "pan") setDragging(true);
    svgRef.current?.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d) return;
    if (d.kind === "pan") {
      const [x, y] = toRoot(e.clientX, e.clientY);
      view.current.x = d.vx + (x - d.sx);
      view.current.y = d.vy + (y - d.sy);
      applyView();
      return;
    }
    const [x, y] = toLocal(e.clientX, e.clientY);
    if (d.kind === "wall") {
      const raw = d.axis === "v" ? x - d.start[0] : y - d.start[1];
      d.offset = Math.round(raw / CELL) * CELL;
      d.el.setAttribute("transform", d.axis === "v" ? `translate(${d.offset} 0)` : `translate(0 ${d.offset})`);
      showLabel([x, y], `${d.offset > 0 ? "+" : ""}${d.offset} cm`);
    } else {
      d.dx = Math.round((x - d.start[0]) / 5) * 5;
      d.dy = Math.round((y - d.start[1]) / 5) * 5;
      d.el.style.transform = `translate(${d.dx}px, ${d.dy}px)`;
    }
  };

  const onPointerUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    drag.current = null;
    svgRef.current?.releasePointerCapture(e.pointerId);
    hideLabel();
    setDragging(false);
    if (!d || d.kind === "pan") return;
    if (d.kind === "wall") {
      d.el.removeAttribute("transform");
      if (d.offset) onWallDrop?.(d.id, d.offset);
    } else {
      d.el.classList.remove("dragging");
      d.el.style.transform = "";
      if (d.dx || d.dy) onFurnitureDrop?.(d.id, d.dx, d.dy);
    }
  };

  const walls = to.walls.map((w) => interpWall(w, from, t));
  const removedWalls = from && t < 1 ? from.walls.filter((w) => !to.walls.some((x) => x.id === w.id)) : [];
  const openingPos = (o: OpeningInfo): OpeningInfo => {
    const prev = from?.openings.find((x) => x.id === o.id);
    if (!prev || t >= 1) return o;
    return { ...o, x: lerp(prev.x, o.x, t), y: lerp(prev.y, o.y, t) };
  };
  const openings = to.openings.map(openingPos);
  const glowIds = new Set(focus.ids);

  const roomShapes = to.rooms.map((info) => {
    const room = plan.rooms.find((r) => r.id === info.id)!;
    const prevRoom = from?.plan.rooms.find((r) => r.id === info.id);
    const prevInfo = from?.rooms.find((r) => r.id === info.id);
    let points = room.polygon;
    let crossFrom: Point[] | null = null;
    if (prevRoom && t < 1) {
      if (prevRoom.polygon.length === room.polygon.length) points = room.polygon.map(([x, y], i) => [lerp(prevRoom.polygon[i][0], x, t), lerp(prevRoom.polygon[i][1], y, t)]);
      else crossFrom = prevRoom.polygon;
    }
    const label = to.labels.get(info.id) ?? info.centroid;
    const prevLabel = from?.labels.get(info.id);
    const lp: Point = prevLabel && t < 1 ? [lerp(prevLabel[0], label[0], t), lerp(prevLabel[1], label[1], t)] : label;
    const area = prevInfo && t < 1 ? lerp(prevInfo.area, info.area, t) : info.area;
    return { info, room, points, crossFrom, lp, area, isNew: !!from && !prevRoom && t < 1 };
  });
  const removedRooms = from && t < 1 ? from.plan.rooms.filter((r) => !plan.rooms.some((x) => x.id === r.id)) : [];

  const hoveredRoom = hover?.kind === "room" ? to.rooms.find((r) => r.id === hover.id) : null;
  const hoveredWall = hover?.kind === "wall" ? to.walls.find((w) => w.id === hover.id) : null;

  return (
    <div className="relative h-full w-full">
      <svg
        ref={svgRef}
        viewBox={vb}
        className={cn("h-full w-full touch-none select-none", interactive && "cursor-grab active:cursor-grabbing")}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        role="img"
        aria-label={`Floor plan: ${to.rooms.map((r) => `${r.name} ${r.area} square meters`).join(", ")}`}
      >
        <defs>
          <pattern id="tiles" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#d6e7ef" strokeWidth="1" />
          </pattern>
          <pattern id="boards" width="160" height="18" patternUnits="userSpaceOnUse">
            <path d="M 0 18 H 160 M 70 0 V 18" fill="none" stroke="#e6e3f4" strokeWidth="1" />
          </pattern>
          <pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="8" stroke="#ffffff" strokeOpacity="0.28" strokeWidth="3" />
          </pattern>
          <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="9" />
          </filter>
        </defs>
        <g ref={viewRef}>
          <rect x={-12} y={-12} width={plan.width + 24} height={plan.height + 24} rx={14} fill="#1b2232" opacity={0.06} filter="url(#glow)" />

          {removedRooms.map((r) => (
            <path key={`gone-${r.id}`} d={polygonPath(r.polygon)} fill={ROOM_FILL[r.type]} opacity={1 - t} />
          ))}
          {roomShapes.map(({ info, room, points, crossFrom, isNew }) => (
            <g
              key={room.id}
              onPointerEnter={() => setHover({ kind: "room", id: room.id })}
              onPointerLeave={() => setHover((h) => (h?.id === room.id ? null : h))}
              opacity={isNew ? t : 1}
            >
              {crossFrom && <path d={polygonPath(crossFrom)} fill={ROOM_FILL[room.type]} opacity={1 - t} />}
              <path d={polygonPath(points)} fill={ROOM_FILL[info.type]} opacity={crossFrom ? t : 1} />
              {(info.type === "bathroom" || info.type === "kitchen") && <path d={polygonPath(points)} fill="url(#tiles)" opacity={crossFrom ? t * 0.9 : 0.9} />}
              {(info.type === "bedroom" || info.type === "living" || info.type === "kitchen_living" || info.type === "study") && (
                <path d={polygonPath(points)} fill="url(#boards)" opacity={crossFrom ? t * 0.8 : 0.8} />
              )}
              {glowIds.has(room.id) && glow > 0 && (
                <path d={polygonPath(points)} fill={ACCENT} opacity={0.13 * glow} className="pointer-events-none" />
              )}
            </g>
          ))}

          {to.furniture.map((f) => {
            const prev = from?.furniture.find((x) => x.id === f.id);
            const x = prev && t < 1 ? lerp(prev.x, f.x, t) : f.x;
            const y = prev && t < 1 ? lerp(prev.y, f.y, t) : f.y;
            const isNew = !!from && !prev && t < 1;
            const appear = isNew ? Math.min(1, Math.max(0, (t - 0.25) / 0.75)) : 1;
            return (
              <g
                key={f.id}
                data-furniture={f.id}
                className={cn("furniture", interactive && "cursor-move")}
                onDoubleClick={() => interactive && onFurnitureRotate?.(f.id)}
              >
                <g transform={`translate(${x} ${y - (1 - appear) * 18}) rotate(${f.rotation}) scale(${0.92 + appear * 0.08})`} opacity={appear}>
                  <FurnitureShape type={f.type} />
                </g>
              </g>
            );
          })}
          {from && t < 1 && from.furniture.filter((f) => !to.furniture.some((x) => x.id === f.id)).map((f) => (
            <g key={`gone-${f.id}`} transform={`translate(${f.x} ${f.y}) rotate(${f.rotation})`} opacity={1 - t}>
              <FurnitureShape type={f.type} />
            </g>
          ))}

          {removedWalls.map((w) => (
            <rect key={`gone-${w.id}`} {...wallRect(w)} fill={ACCENT} opacity={(1 - t) * 0.9} />
          ))}
          {[...walls].sort((a, b) => a.thickness - b.thickness).map((w) => {
            const movable = !w.loadBearing && !w.exterior;
            const changed = changedWalls.has(w.id);
            const pieces = wallPieces(w, openings.filter((o) => o.wallId === w.id));
            return (
              <g
                key={w.id}
                data-wall={w.id}
                data-axis={w.axis}
                data-movable={movable ? "1" : "0"}
                opacity={w.opacity}
                className={cn(interactive && (movable ? (w.axis === "v" ? "cursor-col-resize" : "cursor-row-resize") : "cursor-not-allowed"))}
                onPointerEnter={() => setHover({ kind: "wall", id: w.id })}
                onPointerLeave={() => setHover((h) => (h?.id === w.id ? null : h))}
              >
                {changed && glow > 0 && <rect {...wallRect(w)} fill={ACCENT} opacity={0.55 * glow} filter="url(#glow)" />}
                {pieces.map((p, i) => {
                  const r = wallRect(p, (i === 0 && p.start === w.start) || (i === pieces.length - 1 && p.end === w.end));
                  return (
                    <g key={i}>
                      <rect {...r} fill={changed && glow > 0 ? ACCENT : wallColor(w)} />
                      {w.loadBearing && !w.exterior && <rect {...r} fill="url(#hatch)" />}
                    </g>
                  );
                })}
                <rect {...wallRect(w)} fill="transparent" stroke={hover?.id === w.id && movable && interactive ? ACCENT : "none"} strokeWidth={2} vectorEffect="non-scaling-stroke" />
                {interactive && <rect {...wallRect({ ...w, thickness: Math.max(w.thickness, 26) }, false)} fill="transparent" />}
              </g>
            );
          })}

          {openings.map((o) =>
            o.type === "window" ? <Window key={o.id} o={o} wall={to.walls.find((w) => w.id === o.wallId)} /> : <Door key={o.id} o={o} d={to} />,
          )}

          {beforeDerived && (
            <g className="pointer-events-none">
              {to.furniture
                .filter((f) => !beforeDerived.furniture.some((x) => x.id === f.id && x.x === f.x && x.y === f.y && x.rotation === f.rotation))
                .map((f) => (
                  <rect key={`new-${f.id}`} x={f.rect.x0 - 6} y={f.rect.y0 - 6} width={f.rect.x1 - f.rect.x0 + 12} height={f.rect.y1 - f.rect.y0 + 12} rx={8} fill="#22c55e" fillOpacity={0.08} stroke="#16a34a" strokeWidth={1.5} strokeDasharray="5 4" vectorEffect="non-scaling-stroke" />
                ))}
              {beforeDerived.furniture
                .filter((f) => !to.furniture.some((x) => x.id === f.id))
                .map((f) => (
                  <rect key={`old-${f.id}`} x={f.rect.x0} y={f.rect.y0} width={f.rect.x1 - f.rect.x0} height={f.rect.y1 - f.rect.y0} rx={6} fill="none" stroke="#ea580c" strokeWidth={1.5} strokeDasharray="5 4" vectorEffect="non-scaling-stroke" />
                ))}
              {beforeDerived.walls.filter((w) => !w.exterior).map((w) => {
                const now = to.walls.find((x) => x.id === w.id);
                const same = now && now.line === w.line && now.start === w.start && now.end === w.end;
                if (same) return null;
                const r = wallRect(w);
                return <rect key={w.id} {...r} fill="#fb923c" fillOpacity={0.18} stroke="#ea580c" strokeWidth={1.5} strokeDasharray="6 4" vectorEffect="non-scaling-stroke" />;
              })}
            </g>
          )}

          {roomShapes.map(({ info, lp, area }) => {
            const prevArea = beforeDerived?.rooms.find((r) => r.id === info.id)?.area;
            const delta = beforeDerived ? Math.round((info.area - (prevArea ?? 0)) * 10) / 10 : 0;
            return (
              <g key={`label-${info.id}`} transform={`translate(${lp[0]} ${lp[1]})`} className="pointer-events-none">
                <rect
                  x={-Math.max(info.name.length * (compact ? 4.6 : 5.2), 40) - 14}
                  y={compact ? -24 : -28}
                  width={(Math.max(info.name.length * (compact ? 4.6 : 5.2), 40) + 14) * 2}
                  height={compact ? 48 : 56}
                  rx={compact ? 14 : 16}
                  fill="#ffffff"
                  fillOpacity={0.82}
                  stroke="#1b2232"
                  strokeOpacity={0.06}
                />
                <text textAnchor="middle" y={compact ? -4 : -6} fontSize={compact ? 15 : 17} fontWeight={600} fill="#1f2638" className="font-sans">
                  {info.name}
                </text>
                <text textAnchor="middle" y={compact ? 15 : 17} fontSize={compact ? 13 : 15} fill="#5b6478" className="font-mono tabular-nums">
                  {area.toFixed(1)} m²
                </text>
                {beforeDerived && delta !== 0 && (
                  <g transform={`translate(0 ${compact ? 36 : 42})`}>
                    <rect x={-36} y={-12} width={72} height={24} rx={12} fill={delta > 0 ? "#dcfce7" : "#ffedd5"} />
                    <text textAnchor="middle" dominantBaseline="central" fontSize={13} fontWeight={600} fill={delta > 0 ? "#15803d" : "#c2410c"} className="font-mono">
                      {delta > 0 ? "+" : ""}
                      {delta.toFixed(1)}
                    </text>
                  </g>
                )}
                {beforeDerived && prevArea === undefined && (
                  <g transform={`translate(0 ${compact ? 36 : 42})`}>
                    <rect x={-26} y={-12} width={52} height={24} rx={12} fill="#e0e7ff" />
                    <text textAnchor="middle" dominantBaseline="central" fontSize={12} fontWeight={600} fill={ACCENT}>
                      new
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {hoveredRoom && !dragging && (
            <>
              <Dimension a={[hoveredRoom.bbox.x0, hoveredRoom.bbox.y0]} b={[hoveredRoom.bbox.x1, hoveredRoom.bbox.y0]} offset={[0, 34]} label={`${hoveredRoom.bbox.x1 - hoveredRoom.bbox.x0}`} />
              <Dimension a={[hoveredRoom.bbox.x0, hoveredRoom.bbox.y0]} b={[hoveredRoom.bbox.x0, hoveredRoom.bbox.y1]} offset={[34, 0]} label={`${hoveredRoom.bbox.y1 - hoveredRoom.bbox.y0}`} />
            </>
          )}
          {hoveredWall && !dragging && (
            <Dimension
              a={hoveredWall.axis === "h" ? [hoveredWall.start, hoveredWall.line] : [hoveredWall.line, hoveredWall.start]}
              b={hoveredWall.axis === "h" ? [hoveredWall.end, hoveredWall.line] : [hoveredWall.line, hoveredWall.end]}
              offset={hoveredWall.axis === "h" ? [0, -30] : [-30, 0]}
              label={`${hoveredWall.end - hoveredWall.start}`}
            />
          )}

          <g ref={labelRef} style={{ display: "none" }} className="pointer-events-none">
            <rect x={-40} y={-14} width={80} height={28} rx={14} fill={ACCENT} />
            <text ref={labelText} textAnchor="middle" dominantBaseline="central" fontSize={14} fill="white" fontWeight={600} className="font-mono" />
          </g>
        </g>
      </svg>
      {!compact && (
        <div className="absolute right-3 bottom-3 flex flex-col overflow-hidden rounded-xl border bg-card/90 shadow-sm backdrop-blur-sm">
          <Button variant="ghost" size="icon-sm" aria-label="Zoom in" onClick={() => zoomBy(1.25)} className="rounded-none">
            <Plus />
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label="Zoom out" onClick={() => zoomBy(0.8)} className="rounded-none border-t">
            <Minus />
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label="Fit to screen" onClick={fit} className="rounded-none border-t">
            <Scan />
          </Button>
        </div>
      )}
    </div>
  );
}
