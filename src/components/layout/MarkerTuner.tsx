"use client";

import { Paintbrush, RotateCcw, X } from "lucide-react";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { cn } from "@/lib/cn";
import {
  buildMarkerPath,
  MARKER_STORAGE_KEY,
  randomSeed,
  resolveTune,
  saveMarkerTunes,
  type MarkerTune,
  type MarkerTuneMap,
} from "@/lib/markerTune";

type TunerLabel = { id: string; label: string };

const PRESETS = ["#e8323c", "#d92632", "#ff2b4d", "#c1121f", "#f97316", "#315efb"];

const noopSubscribe = () => () => {};

/** Shown in dev builds, or in production with `?tune` in the URL. */
const getArmed = () =>
  typeof window !== "undefined" &&
  (process.env.NODE_ENV !== "production" || new URLSearchParams(window.location.search).has("tune"));

const subscribeToTunes = (onChange: () => void) => {
  window.addEventListener("marker-tune-change", onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener("marker-tune-change", onChange);
    window.removeEventListener("storage", onChange);
  };
};

/**
 * Runtime panel for the marker underlines on the angled overlay labels
 * (step 11). Lists every label as a button; opening one exposes its stroke
 * controls: color, thickness, opacity, letter overlap, length, waviness,
 * frequency, roughness, tilt plus "new shape" (re-seed), "apply to all"
 * (keeps every label's unique shape) and per-label / global reset.
 *
 * Hidden for visitors: shown in dev builds or with `?tune` in the URL.
 * Overrides persist in localStorage; `MarkerLine` picks the changes up.
 */
export function MarkerTuner({ labels }: { labels: TunerLabel[] }) {
  const armed = useSyncExternalStore(noopSubscribe, getArmed, () => false);
  const mapJson = useSyncExternalStore(
    subscribeToTunes,
    () => window.localStorage.getItem(MARKER_STORAGE_KEY) ?? "",
    () => "",
  );
  const map = useMemo<MarkerTuneMap>(() => {
    if (!mapJson) return {};
    try {
      const parsed: unknown = JSON.parse(mapJson);
      return parsed && typeof parsed === "object" ? (parsed as MarkerTuneMap) : {};
    } catch {
      return {};
    }
  }, [mapJson]);

  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  // Ctrl+M (⌘M on Mac) toggles the panel; the gate keeps visitors out.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!getArmed()) return;
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
      if (event.key.toLowerCase() !== "m") return;
      event.preventDefault();
      setOpen((value) => !value);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!armed) return null;

  const tuneOf = (id: string): MarkerTune => resolveTune(id, map[id]);

  const update = (id: string, patch: Partial<MarkerTune>) => {
    saveMarkerTunes({ ...map, [id]: { ...map[id], ...patch } });
  };

  const resetOne = (id: string) => {
    const next: MarkerTuneMap = { ...map };
    delete next[id];
    saveMarkerTunes(next);
  };

  const resetAll = () => saveMarkerTunes({});

  const applyToAll = (id: string) => {
    const source: Partial<MarkerTune> = { ...map[id] };
    delete source.seed; // keep every label's own unique wave shape
    const next: MarkerTuneMap = {};
    for (const label of labels) {
      // Full override per label so "apply to all" really wins over old values;
      // the selected label keeps its own seed as well.
      next[label.id] = { ...source, ...(label.id === id ? (map[id] ?? {}) : {}) };
    }
    saveMarkerTunes(next);
  };

  const active = selected ? labels.find((item) => item.id === selected) : null;

  return (
    <div className="fixed bottom-5 right-5 z-[90] flex flex-col items-end print:hidden">
      {open && (
        <div className="mb-3 max-h-[min(46rem,72vh)] w-[21.5rem] max-w-[calc(100vw-2.5rem)] overflow-y-auto rounded-3xl border border-border bg-surface p-5 shadow-float">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[0.9375rem] font-semibold text-ink">Маркерные линии</h2>
              <p className="mt-1 text-[0.6875rem] leading-snug text-ink-muted">
                Подчёркивания наклонных надписей. Настройки хранятся в этом браузере.
                Открытие/скрытие — Ctrl+M.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Закрыть панель"
              className="flex size-8 shrink-0 items-center justify-center rounded-full border border-border text-ink-secondary transition-colors hover:border-ink hover:text-ink"
            >
              <X aria-hidden className="size-4" />
            </button>
          </div>

          {active ? (
            <MarkerEditor
              label={active}
              tune={tuneOf(active.id)}
              isCustom={Boolean(map[active.id])}
              onChange={(patch) => update(active.id, patch)}
              onBack={() => setSelected(null)}
              onShuffle={() => update(active.id, { seed: randomSeed() })}
              onReset={() => resetOne(active.id)}
              onApplyToAll={() => applyToAll(active.id)}
            />
          ) : (
            <>
              <ul className="mt-4 space-y-1.5">
                {labels.map((label) => {
                  const tune = tuneOf(label.id);
                  return (
                    <li key={label.id}>
                      <button
                        type="button"
                        onClick={() => setSelected(label.id)}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-2xl border px-3 py-2.5 text-left transition-colors",
                          "border-border hover:border-ink",
                        )}
                      >
                        <MarkerPreview tune={tune} className="h-4 w-12 shrink-0" />
                        <span className="min-w-0 flex-1 truncate font-mono text-[0.6875rem] uppercase tracking-[0.06em] text-ink">
                          {label.label}
                        </span>
                        {!tune.enabled && (
                          <span className="font-mono text-[0.5625rem] uppercase text-ink-muted">выкл</span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
              <button
                type="button"
                onClick={resetAll}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-full border border-border px-3 py-2 font-mono text-[0.625rem] uppercase tracking-[0.12em] text-ink-secondary transition-colors hover:border-ink hover:text-ink"
              >
                <RotateCcw aria-hidden className="size-3" />
                Сбросить все
              </button>
            </>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label="Настройка маркерных линий"
        aria-expanded={open}
        className="flex size-12 items-center justify-center rounded-full bg-ink text-white shadow-float transition-colors hover:bg-primary"
      >
        <Paintbrush aria-hidden className="size-5" />
      </button>
    </div>
  );
}

function MarkerPreview({ tune, className }: { tune: MarkerTune; className?: string }) {
  const shape = buildMarkerPath(tune);
  return (
    <svg aria-hidden viewBox="0 0 200 40" preserveAspectRatio="none" className={cn("overflow-visible", className)}>
      <path d={shape.d} fill="none" stroke={tune.color} strokeWidth={tune.thickness * 0.7} strokeLinecap="round" opacity={tune.opacity} />
      <path d={shape.d2} fill="none" stroke={tune.color} strokeWidth={tune.thickness * 0.45} strokeLinecap="round" opacity={tune.opacity * 0.35} />
    </svg>
  );
}

function MarkerEditor({
  label,
  tune,
  isCustom,
  onChange,
  onBack,
  onShuffle,
  onReset,
  onApplyToAll,
}: {
  label: TunerLabel;
  tune: MarkerTune;
  isCustom: boolean;
  onChange: (patch: Partial<MarkerTune>) => void;
  onBack: () => void;
  onShuffle: () => void;
  onReset: () => void;
  onApplyToAll: () => void;
}) {
  return (
    <div className="mt-4">
      <button
        type="button"
        onClick={onBack}
        className="font-mono text-[0.625rem] uppercase tracking-[0.12em] text-ink-muted transition-colors hover:text-ink"
      >
        ← все надписи
      </button>

      <div className="mt-3 rounded-2xl border border-border bg-canvas px-4 py-3">
        <MarkerPreview tune={tune} className="h-10 w-full" />
      </div>
      <p className="mt-2 truncate font-mono text-[0.6875rem] uppercase tracking-[0.06em] text-ink">{label.label}</p>

      <label className="mt-4 flex items-center gap-2.5 text-[0.8125rem] text-ink">
        <input
          type="checkbox"
          checked={tune.enabled}
          onChange={(event) => onChange({ enabled: event.target.checked })}
          className="size-4 accent-[var(--color-primary)]"
        />
        Линия включена
      </label>

      <div className="mt-4">
        <span className="font-mono text-[0.625rem] uppercase tracking-[0.12em] text-ink-muted">Цвет</span>
        <div className="mt-1.5 flex items-center gap-2">
          <input
            type="color"
            value={tune.color}
            onChange={(event) => onChange({ color: event.target.value })}
            aria-label="Цвет линии"
            className="size-8 cursor-pointer rounded-lg border border-border bg-surface p-0.5"
          />
          {PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => onChange({ color: preset })}
              aria-label={`Цвет ${preset}`}
              className={cn(
                "size-6 rounded-full border transition-transform hover:scale-110",
                tune.color.toLowerCase() === preset ? "border-ink ring-2 ring-[var(--color-primary)]" : "border-border",
              )}
              style={{ backgroundColor: preset }}
            />
          ))}
        </div>
      </div>

      <div className="mt-4 space-y-3">
        <Slider label="Толщина" unit="px" value={tune.thickness} min={1} max={10} step={0.5} onChange={(thickness) => onChange({ thickness })} />
        <Slider label="Плотность" value={tune.opacity} min={0.15} max={1} step={0.05} onChange={(opacity) => onChange({ opacity })} />
        <Slider label="Наезд на буквы" unit="em" value={tune.offsetY} min={-0.15} max={0.35} step={0.01} onChange={(offsetY) => onChange({ offsetY })} />
        <Slider label="Длина" unit="%" value={tune.lengthPct} min={70} max={120} step={1} onChange={(lengthPct) => onChange({ lengthPct })} />
        <Slider label="Волнистость" value={tune.amplitude} min={0} max={14} step={0.5} onChange={(amplitude) => onChange({ amplitude })} />
        <Slider label="Частота волн" value={tune.cycles} min={0.4} max={4} step={0.1} onChange={(cycles) => onChange({ cycles })} />
        <Slider label="Неровность" value={tune.roughness} min={0} max={8} step={0.25} onChange={(roughness) => onChange({ roughness })} />
        <Slider label="Наклон" unit="°" value={tune.tilt} min={0} max={6} step={0.25} onChange={(tilt) => onChange({ tilt })} />
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onShuffle}
          className="rounded-full bg-ink px-3 py-2 font-mono text-[0.625rem] uppercase tracking-[0.12em] text-white transition-colors hover:bg-primary"
        >
          Новая форма
        </button>
        <button
          type="button"
          onClick={onApplyToAll}
          className="rounded-full border border-border px-3 py-2 font-mono text-[0.625rem] uppercase tracking-[0.12em] text-ink-secondary transition-colors hover:border-ink hover:text-ink"
        >
          Ко всем
        </button>
        <button
          type="button"
          onClick={onReset}
          disabled={!isCustom}
          className="col-span-2 rounded-full border border-border px-3 py-2 font-mono text-[0.625rem] uppercase tracking-[0.12em] text-ink-secondary transition-colors hover:border-ink hover:text-ink disabled:pointer-events-none disabled:opacity-40"
        >
          Сбросить эту
        </button>
      </div>
    </div>
  );
}

function Slider({
  label,
  unit,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  unit?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between font-mono text-[0.625rem] uppercase tracking-[0.12em] text-ink-muted">
        <span>{label}</span>
        <span className="tabular-nums text-ink-secondary">
          {Number.isInteger(step) ? value.toFixed(0) : value.toFixed(2)}
          {unit ? ` ${unit}` : ""}
        </span>
      </span>
      <input
        type="range"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(event) => onChange(Number(event.target.value))}
        className="mt-1 w-full accent-[var(--color-primary)]"
      />
    </label>
  );
}
