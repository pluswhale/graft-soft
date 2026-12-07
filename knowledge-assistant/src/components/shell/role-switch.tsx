"use client";

import { Headset, User } from "lucide-react";
import { useAppState } from "@/components/app-state";
import { cn } from "@/lib/utils";
import type { Role } from "@/lib/types";

const OPTIONS: { value: Role; label: string; short: string; icon: typeof User }[] = [
  { value: "customer", label: "Customer", short: "Customer", icon: User },
  { value: "agent", label: "Support agent", short: "Agent", icon: Headset },
];

export function RoleSwitch() {
  const { role, setRole } = useAppState();
  return (
    <div role="group" aria-label="Viewing as" className="inline-flex h-8 items-center rounded-lg border bg-muted/60 p-0.5">
      {OPTIONS.map(({ value, label, short, icon: Icon }) => (
        <button
          key={value}
          type="button"
          aria-pressed={role === value}
          onClick={() => setRole(value)}
          className={cn(
            "inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-muted-foreground transition-colors",
            role === value && "bg-card text-foreground shadow-xs ring-1 ring-border",
          )}
        >
          <Icon className="size-3.5" />
          <span className="hidden sm:inline">{label}</span>
          <span className="sm:hidden">{short}</span>
        </button>
      ))}
    </div>
  );
}
