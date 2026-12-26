"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { RotateCcw } from "lucide-react";
import { useState } from "react";
import { useAppState } from "@/components/app-state";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { LogoMark } from "./logo";
import { NAV } from "./nav";

export function Sidebar() {
  const pathname = usePathname();
  const { resetDemo } = useAppState();
  const [resetting, setResetting] = useState(false);

  return (
    <aside className="hidden w-60 shrink-0 flex-col border-r bg-sidebar md:flex">
      <div className="flex h-14 items-center gap-2.5 px-5">
        <LogoMark className="size-7" />
        <div className="leading-tight">
          <div className="text-sm font-semibold tracking-tight">Knowledge Assistant</div>
          <div className="text-[11px] text-muted-foreground">Orbitask support · sample</div>
        </div>
      </div>
      <nav className="mt-3 flex flex-col gap-0.5 px-3" aria-label="Main">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-9 items-center gap-2.5 rounded-lg px-3 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
                active && "bg-accent font-medium text-accent-foreground hover:bg-accent hover:text-accent-foreground",
              )}
            >
              <Icon className="size-4" />
              {label}
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto space-y-3 p-4">
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          Documents are processed in your browser. Relevant text snippets are sent to the LLM provider to generate answers.
        </p>
        <Button
          variant="outline"
          size="sm"
          className="w-full"
          disabled={resetting}
          onClick={async () => {
            if (!window.confirm("Reset the demo? This deletes your documents, tickets, chat and eval runs.")) return;
            setResetting(true);
            await resetDemo();
            setResetting(false);
          }}
        >
          <RotateCcw />
          {resetting ? "Resetting…" : "Reset demo"}
        </Button>
      </div>
    </aside>
  );
}

export function MobileNav() {
  const pathname = usePathname();
  return (
    <nav className="grid shrink-0 grid-cols-4 border-t bg-card pb-[env(safe-area-inset-bottom)] md:hidden" aria-label="Main">
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn("flex flex-col items-center gap-1 py-2 text-[11px] text-muted-foreground", active && "text-primary")}
          >
            <Icon className="size-5" />
            {label === "Knowledge Base" ? "Knowledge" : label}
          </Link>
        );
      })}
    </nav>
  );
}
