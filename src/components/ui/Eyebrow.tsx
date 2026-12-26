import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type EyebrowProps = {
  children: ReactNode;
  className?: string;
};

export function Eyebrow({ children, className }: EyebrowProps) {
  return (
    <p
      className={cn("font-mono text-[0.75rem] uppercase tracking-[0.12em] text-ink-secondary", className)}
    >
      {children}
    </p>
  );
}
