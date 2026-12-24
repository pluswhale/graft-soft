"use client";

import { useEffect, useRef, useState } from "react";
import type { Dictionary } from "@/content/types";
import { cn } from "@/lib/cn";

type BrandTouchLinesProps = {
  lines: Dictionary["brandTouch"]["lines"];
  accentWord: Dictionary["brandTouch"]["accentWord"];
};

/**
 * Скролл-подсветка манифеста: строки загораются по мере прокрутки.
 * Референс: Groq.
 */
export function BrandTouchLines({ lines, accentWord }: BrandTouchLinesProps) {
  const containerRef = useRef<HTMLParagraphElement>(null);
  const [activeCount, setActiveCount] = useState(1);

  // Лозунг — акцентные строки; финал — приглушённая строка под ними
  const sloganLines = lines.filter((line) => line.strong);
  const finaleLines = lines.filter((line) => !line.strong);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const update = () => {
      const rect = container.getBoundingClientRect();
      const viewportCenter = window.innerHeight * 0.55;
      const lineProgress = (viewportCenter - rect.top) / Math.max(rect.height / sloganLines.length, 1);
      setActiveCount(Math.max(1, Math.min(sloganLines.length, Math.ceil(lineProgress + 0.5))));
    };

    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [sloganLines.length]);

  // Ступенька лозунга: строго нарастающий сдвиг влево→вправо (мобилка меньше, чтобы не было переполнения)
  const stepClasses = ["", "pl-[0.75rem] md:pl-[2.25rem]", "pl-[1.5rem] md:pl-[4.5rem]"];

  return (
    <p ref={containerRef} className="brand-lines mx-auto grid w-fit max-w-full gap-2 text-left text-[clamp(1.6rem,0.85rem+1.2vw,1.9rem)] font-bold leading-[1.15] tracking-[-0.03em]">
      {sloganLines.map((line, sloganIndex) => {
        const isAccent = Boolean(accentWord) && line.text.startsWith(`${accentWord} `);
        // Порядковый номер акцентной строки — задаёт ширину ступеньки
        const accentOrdinal = isAccent
          ? sloganLines.slice(0, sloganIndex).filter((prev) => accentWord && prev.text.startsWith(`${accentWord} `)).length
          : 0;
        const accent = isAccent ? (
          <>
            <span className="text-primary">{accentWord}</span>
            {line.text.slice(accentWord.length)}
          </>
        ) : (
          line.text
        );
        return (
          <span
            key={line.text}
            data-active={sloganIndex < activeCount}
            className={cn("brand-line block text-left transition-colors duration-500", isAccent && stepClasses[accentOrdinal])}
          >
            {accent}
          </span>
        );
      })}
      {finaleLines.map((line) => (
        <span
          key={line.text}
          className="mt-6 block text-center text-[0.55em] font-medium leading-[1.35] text-ink-muted/70"
        >
          {line.text}
        </span>
      ))}
    </p>
  );
}
