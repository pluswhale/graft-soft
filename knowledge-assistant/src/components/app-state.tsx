"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { db, getSetting, resetDatabase, setSetting } from "@/lib/db";
import { loadSampleKb } from "@/lib/ingest";
import { loadModels, onModelProgress, type ModelProgress } from "@/lib/ml/client";
import { invalidateIndex } from "@/lib/retrieval";
import { useIsDesktop } from "@/lib/use-media";
import type { AppConfig } from "@/lib/chat-protocol";
import type { Role } from "@/lib/types";

export interface ChunkPreview {
  docTitle: string;
  headingPath: string[];
  text: string;
  visibility?: "public" | "internal";
  highlight?: string;
  label?: string;
}

export interface ToolToggles {
  webSearch: boolean;
  codeExecution: boolean;
}

interface AppState {
  role: Role;
  setRole: (role: Role) => void;
  toggles: ToolToggles;
  setToggle: (name: keyof ToolToggles, value: boolean) => void;
  traceOpen: boolean;
  setTraceOpen: (open: boolean) => void;
  desktop: boolean;
  activeTraceId: string | null;
  setActiveTraceId: (id: string | null) => void;
  models: ModelProgress;
  modelsReady: boolean;
  modelError: string | null;
  kbLoading: boolean;
  loadSample: () => Promise<void>;
  resetDemo: () => Promise<void>;
  preview: ChunkPreview | null;
  setPreview: (preview: ChunkPreview | null) => void;
  appConfig: AppConfig | null;
  capacityUntil: number;
  setCapacityUntil: (until: number) => void;
}

const AppStateContext = createContext<AppState | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const role = useLiveQuery(() => getSetting<Role>("role", "customer"), [], "customer");
  const toggles = useLiveQuery(
    () => getSetting<ToolToggles>("toggles", { webSearch: false, codeExecution: false }),
    [],
    { webSearch: false, codeExecution: false },
  );
  const [traceOpenChoice, setTraceOpen] = useState<boolean | null>(null);
  const desktop = useIsDesktop();
  const pathname = usePathname();
  const traceOpen = traceOpenChoice ?? (desktop && pathname === "/");
  const [activeTraceId, setActiveTraceId] = useState<string | null>(null);
  const [models, setModels] = useState<ModelProgress>({ embedder: 0, reranker: 0 });
  const [modelsReady, setModelsReady] = useState(false);
  const [modelError, setModelError] = useState<string | null>(null);
  const [kbLoading, setKbLoading] = useState(false);
  const [preview, setPreview] = useState<ChunkPreview | null>(null);
  const [appConfig, setAppConfig] = useState<AppConfig | null>(null);
  const [capacityUntil, setCapacityUntil] = useState(0);

  const loadSample = useCallback(async () => {
    setKbLoading(true);
    try {
      await loadSampleKb();
      await setSetting("initialized", true);
    } finally {
      setKbLoading(false);
    }
  }, []);

  useEffect(() => {
    const off = onModelProgress(setModels);
    loadModels()
      .then(() => setModelsReady(true))
      .catch((e: Error) => setModelError(e.message));
    fetch("/api/config")
      .then((r) => r.json())
      .then(setAppConfig)
      .catch(() => {});
    getSetting("initialized", false).then((done) => {
      if (!done) void loadSample();
    });
    return off;
  }, [loadSample]);

  const resetDemo = useCallback(async () => {
    await resetDatabase();
    invalidateIndex();
    setActiveTraceId(null);
    await loadSample();
  }, [loadSample]);

  const value = useMemo<AppState>(
    () => ({
      role,
      setRole: (r) => void setSetting("role", r),
      toggles,
      setToggle: (name, v) => void setSetting("toggles", { ...toggles, [name]: v }),
      traceOpen,
      setTraceOpen,
      desktop,
      activeTraceId,
      setActiveTraceId,
      models,
      modelsReady,
      modelError,
      kbLoading,
      loadSample,
      resetDemo,
      preview,
      setPreview,
      appConfig,
      capacityUntil,
      setCapacityUntil,
    }),
    [role, toggles, traceOpen, desktop, activeTraceId, models, modelsReady, modelError, kbLoading, loadSample, resetDemo, preview, appConfig, capacityUntil],
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState() {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error("useAppState must be used inside AppStateProvider");
  return ctx;
}

export const useDocuments = () => useLiveQuery(() => db.documents.orderBy("createdAt").toArray(), [], undefined);
