"use client";

import { ShieldAlert, X } from "lucide-react";
import { useAppState } from "@/components/app-state";

export function ToastView() {
  const { toast, dismissToast } = useAppState();
  if (!toast) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4" role="alert" data-toast>
      <div
        key={toast.id}
        className="animate-in fade-in slide-in-from-bottom-3 pointer-events-auto flex max-w-md items-start gap-3 rounded-2xl border border-orange-200 bg-card px-4 py-3 shadow-lg duration-300"
      >
        <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-orange-100 text-orange-700">
          <ShieldAlert className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">{toast.title}</p>
          {toast.body && <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{toast.body}</p>}
        </div>
        <button type="button" aria-label="Dismiss" className="text-muted-foreground hover:text-foreground" onClick={dismissToast}>
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}
