"use client";

import { ArrowUpRight, FlaskConical, LayoutDashboard, PanelRight } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAppState } from "@/components/app-state";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { LogoMark } from "./logo";

const NAV = [
  { href: "/", label: "Planner", icon: LayoutDashboard },
  { href: "/evals", label: "Evals", icon: FlaskConical },
];

export function Header() {
  const { traceOpen, setTraceOpen, appConfig } = useAppState();
  const pathname = usePathname();
  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b bg-card/80 px-3 backdrop-blur-sm md:gap-3 md:px-5">
      <Link href="/" className="flex items-center gap-2">
        <LogoMark className="size-7" />
        <span className="hidden text-sm font-semibold tracking-tight sm:inline">AI Floor Planner</span>
      </Link>
      <a
        href="https://www.graftsoft.com/"
        target="_blank"
        rel="noopener noreferrer"
        className="group inline-flex h-7 items-center gap-1.5 rounded-full border border-primary/15 bg-accent px-3 text-xs font-medium text-accent-foreground transition-colors hover:border-primary/30"
      >
        <span className="hidden md:inline">Concept demo by</span> Graftsoft
        <ArrowUpRight className="size-3 transition-transform group-hover:translate-x-px group-hover:-translate-y-px" />
      </a>
      <nav className="ml-1 flex items-center gap-0.5 rounded-lg bg-muted/70 p-0.5" aria-label="Main">
        {NAV.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            data-nav={label.toLowerCase()}
            className={cn(
              "inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground",
              pathname === href && "bg-card text-foreground shadow-xs",
            )}
          >
            <Icon className="size-3.5" />
            {label}
          </Link>
        ))}
      </nav>
      <div className="ml-auto flex items-center gap-2">
        {appConfig && (
          <span className="hidden h-8 items-center gap-2 rounded-lg border bg-card px-2.5 font-mono text-[11px] text-muted-foreground lg:inline-flex">
            <span className="size-1.5 rounded-full bg-success" />
            {appConfig.chatModel}
          </span>
        )}
        <Button
          variant={traceOpen ? "secondary" : "outline"}
          size="sm"
          className="h-8"
          aria-label="Trace"
          aria-pressed={traceOpen}
          onClick={() => setTraceOpen(!traceOpen)}
          data-action="trace"
        >
          <PanelRight />
          <span className="hidden sm:inline">Trace</span>
        </Button>
      </div>
    </header>
  );
}
