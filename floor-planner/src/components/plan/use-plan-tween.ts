"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { derive } from "@/lib/plan/derive";
import { labelPoints } from "@/lib/plan/diff";
import type { Plan, Point } from "@/lib/plan/types";

export type Derived = ReturnType<typeof derive> & { labels: Map<string, Point> };

export interface TweenFrame {
  from: Derived | null;
  to: Derived;
  t: number;
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function deriveWithLabels(plan: Plan): Derived {
  const d = derive(plan);
  return { ...d, labels: labelPoints(d.grid) };
}

export function usePlanTween(plan: Plan, instantKey: number, duration = 900): TweenFrame {
  const to = useMemo(() => deriveWithLabels(plan), [plan]);
  const [frame, setFrame] = useState<TweenFrame>({ from: null, to, t: 1 });
  const shownRef = useRef<Derived>(to);
  const instantRef = useRef(instantKey);
  const rafRef = useRef(0);

  useEffect(() => {
    const from = shownRef.current;
    shownRef.current = to;
    cancelAnimationFrame(rafRef.current);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const instant = instantRef.current !== instantKey;
    instantRef.current = instantKey;
    if (from === to || reduce || instant) {
      rafRef.current = requestAnimationFrame(() => setFrame({ from: null, to, t: 1 }));
      return () => cancelAnimationFrame(rafRef.current);
    }
    const start = performance.now();
    const tick = (now: number) => {
      const raw = Math.min(1, (now - start) / duration);
      setFrame({ from, to, t: ease(raw) });
      if (raw < 1) rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [to, instantKey, duration]);

  return frame.to === to ? frame : { from: frame.to, to, t: 0 };
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
