"use client";

import dynamic from "next/dynamic";
import { useCallback, useRef, useState } from "react";
import type { Dictionary } from "@/content/types";
import type { Locale } from "@/lib/i18n";
import { LogoMark } from "@/components/visuals/Logo";

const AssistantPanel = dynamic(() => import("./AssistantPanel").then((module) => module.AssistantPanel), { ssr: false });

type AssistantWidgetProps = {
  locale: Locale;
  copy: Dictionary["assistant"];
  newTabLabel: string;
};

export function AssistantWidget({ locale, copy, newTabLabel }: AssistantWidgetProps) {
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const launcherRef = useRef<HTMLButtonElement>(null);

  const close = useCallback((restoreFocus: boolean) => {
    setOpen(false);
    if (restoreFocus) requestAnimationFrame(() => launcherRef.current?.focus({ preventScroll: true }));
  }, []);

  return (
    <>
      <button
        ref={launcherRef}
        type="button"
        data-cursor="button"
        data-hidden={open}
        inert={open}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setLoaded(true);
          setOpen(true);
        }}
        className="assistant-launcher surface-glass fixed z-40 flex h-14 items-center gap-2.5 rounded-[28px_28px_8px_28px] px-3 text-[0.9375rem] font-semibold tracking-[-0.01em] text-ink lg:pr-5"
      >
        <LogoMark className="size-8" />
        <span className="max-lg:sr-only">{copy.open}</span>
      </button>
      {loaded ? (
        <AssistantPanel open={open} locale={locale} copy={copy} newTabLabel={newTabLabel} onClose={close} />
      ) : null}
    </>
  );
}
