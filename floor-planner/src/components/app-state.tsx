"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { AppConfig } from "@/lib/chat-protocol";
import { db, ensureSample, getSetting, moveCursor, pushSnapshot, resetDemo, setSetting } from "@/lib/db";
import type { Plan } from "@/lib/plan/types";
import type { Snapshot } from "@/lib/types";
import { useIsDesktop } from "@/lib/use-media";

export type ViewMode = "2d" | "3d" | "split";

export interface LastChange {
  before: Plan;
  after: Plan;
  focus: string[];
  at: number;
}

export interface Toast {
  id: number;
  kind: "error" | "info";
  title: string;
  body?: string;
}

interface AppState {
  plan: Plan | null;
  snapshot: Snapshot | null;
  canUndo: boolean;
  canRedo: boolean;
  setLivePlan: (plan: Plan | null, focus?: string[]) => void;
  commit: (plan: Plan, label: string, source: Snapshot["source"], options?: { before?: Plan; focus?: string[]; instant?: boolean }) => Promise<number>;
  undo: () => Promise<void>;
  redo: () => Promise<void>;
  reset: () => Promise<void>;
  instantKey: number;
  view: ViewMode;
  setView: (v: ViewMode) => void;
  compare: boolean;
  setCompare: (v: boolean) => void;
  lastChange: LastChange | null;
  focus: { ids: string[]; at: number };
  traceOpen: boolean;
  setTraceOpen: (v: boolean) => void;
  activeTraceId: string | null;
  setActiveTraceId: (id: string | null) => void;
  capacityUntil: number;
  setCapacityUntil: (t: number) => void;
  appConfig: AppConfig | null;
  desktop: boolean;
  busy: boolean;
  setBusy: (v: boolean) => void;
  toast: Toast | null;
  showToast: (t: Omit<Toast, "id">) => void;
  dismissToast: () => void;
}

const Ctx = createContext<AppState | null>(null);

export function useAppState() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("AppStateProvider missing");
  return ctx;
}

export function AppStateProvider({ children }: { children: ReactNode }) {
  const desktop = useIsDesktop();
  const [ready, setReady] = useState(false);
  const cursor = useLiveQuery(() => (ready ? getSetting<number | null>("cursor", null) : null), [ready]);
  const snapshot = useLiveQuery(() => (cursor ? db.snapshots.get(cursor) : undefined), [cursor]) ?? null;
  const bounds = useLiveQuery(async () => {
    if (!cursor) return { prev: false, next: false };
    const [prev, next] = await Promise.all([db.snapshots.where("id").below(cursor).count(), db.snapshots.where("id").above(cursor).count()]);
    return { prev: prev > 0, next: next > 0 };
  }, [cursor]);

  const [livePlan, setLive] = useState<Plan | null>(null);
  const [instantKey, setInstantKey] = useState(0);
  const [view, setViewState] = useState<ViewMode>("2d");
  const [compare, setCompare] = useState(false);
  const [lastChange, setLastChange] = useState<LastChange | null>(null);
  const [focus, setFocus] = useState<{ ids: string[]; at: number }>({ ids: [], at: 0 });
  const [traceOpen, setTraceOpenState] = useState(false);
  const [activeTraceId, setActiveTraceId] = useState<string | null>(null);
  const [capacityUntil, setCapacityUntil] = useState(0);
  const [appConfig, setAppConfig] = useState<AppConfig | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    void ensureSample().then(() => setReady(true));
    void getSetting<ViewMode>("view", "2d").then((v) => setViewState(v));
    void getSetting<boolean>("traceOpen", false).then((v) => setTraceOpenState(v));
    void fetch("/api/config")
      .then((r) => r.json())
      .then(setAppConfig)
      .catch(() => {});
  }, []);

  const setView = useCallback((v: ViewMode) => {
    setViewState(v);
    void setSetting("view", v);
  }, []);
  const setTraceOpen = useCallback((v: boolean) => {
    setTraceOpenState(v);
    void setSetting("traceOpen", v);
  }, []);

  const plan = livePlan ?? snapshot?.plan ?? null;

  const setLivePlan = useCallback((p: Plan | null, ids?: string[]) => {
    setLive(p);
    if (ids?.length) setFocus({ ids, at: Date.now() });
  }, []);

  const commit = useCallback<AppState["commit"]>(async (p, label, source, options = {}) => {
    const before = options.before ?? (await db.snapshots.get((await getSetting<number>("cursor", 0)) || 0))?.plan;
    const id = await pushSnapshot({ plan: p, label, source, createdAt: Date.now() });
    if (before) setLastChange({ before, after: p, focus: options.focus ?? [], at: Date.now() });
    if (options.focus?.length) setFocus({ ids: options.focus, at: Date.now() });
    if (options.instant) setInstantKey((k) => k + 1);
    setLive(null);
    return id;
  }, []);

  const step = useCallback(
    async (direction: -1 | 1) => {
      if (!snapshot) return;
      const id = await moveCursor(direction);
      if (!id) return;
      const target = await db.snapshots.get(id);
      if (target) setLastChange({ before: snapshot.plan, after: target.plan, focus: [], at: Date.now() });
    },
    [snapshot],
  );

  const reset = useCallback(async () => {
    await resetDemo();
    setLive(null);
    setLastChange(null);
    setCompare(false);
    setActiveTraceId(null);
  }, []);

  const showToast = useCallback((t: Omit<Toast, "id">) => {
    clearTimeout(toastTimer.current);
    setToast({ ...t, id: Date.now() });
    toastTimer.current = setTimeout(() => setToast(null), 5_000);
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  const value = useMemo<AppState>(
    () => ({
      plan,
      snapshot,
      canUndo: !!bounds?.prev && !busy,
      canRedo: !!bounds?.next && !busy,
      setLivePlan,
      commit,
      undo: () => step(-1),
      redo: () => step(1),
      reset,
      instantKey,
      view,
      setView,
      compare,
      setCompare,
      lastChange,
      focus,
      traceOpen,
      setTraceOpen,
      activeTraceId,
      setActiveTraceId,
      capacityUntil,
      setCapacityUntil,
      appConfig,
      desktop,
      busy,
      setBusy,
      toast,
      showToast,
      dismissToast,
    }),
    [plan, snapshot, bounds, busy, setLivePlan, commit, step, reset, instantKey, view, setView, compare, lastChange, focus, traceOpen, setTraceOpen, activeTraceId, capacityUntil, appConfig, desktop, toast, showToast, dismissToast],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
