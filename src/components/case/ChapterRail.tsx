"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";

type RailItem = { id: string; index: string; label: string };

export function ChapterRail({ label }: { label: string }) {
  const [active, setActive] = useState<string | null>(null);
  const [items, setItems] = useState<RailItem[]>([]);

  useEffect(() => {
    const sections = Array.from(document.querySelectorAll<HTMLElement>("section[data-chapter]"));
    const found = sections.map((el) => ({ id: el.id, index: el.dataset.chapter ?? "", label: el.dataset.label ?? "" }));
    const visible = new Map<string, boolean>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) visible.set(entry.target.id, entry.isIntersecting);
        setItems(found);
        setActive(found.find((item) => visible.get(item.id))?.id ?? null);
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    sections.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <nav
      aria-label={label}
      className={cn(
        "case-rail pointer-events-none fixed top-1/2 right-3 z-30 hidden -translate-y-1/2 mix-blend-difference transition-opacity duration-500 min-[1500px]:block",
        active ? "opacity-100" : "opacity-0",
      )}
    >
      <ol className="space-y-3">
        {items.map((item) => (
          <li key={item.id} className="relative">
            <a
              href={`#${item.id}`}
              aria-current={active === item.id ? "true" : undefined}
              className={cn(
                "group flex flex-row-reverse items-center gap-2 font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-white/45 transition-colors hover:text-white",
                active ? "pointer-events-auto" : "pointer-events-none",
              )}
            >
              <span aria-hidden className="rail-bar h-px w-3 bg-white/45 transition-all duration-500" />
              <span>[{item.index}]</span>
              <span className="pointer-events-none absolute right-full mr-2 whitespace-nowrap opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                {item.label}
              </span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
