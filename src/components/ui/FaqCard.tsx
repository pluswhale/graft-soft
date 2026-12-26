"use client";

import { Plus } from "lucide-react";
import { useId, useState } from "react";
import type { CSSProperties } from "react";
import { cn } from "@/lib/cn";

type FaqCardProps = {
  question: string;
  answer: string;
  /** Порядковый номер карточки (с нуля) — рисуется как 01, 02, … */
  index: number;
  /** Inline-стили для li (в колонке-списке карточка держит мобильный `order`). */
  style?: CSSProperties;
};

/**
 * Карточка FAQ: вопрос — кнопка, по нажатию плавно раскрывается ответ
 * (шаг 18). Анимация — через `.faq-answer` (grid-template-rows), механика
 * по наработке variant #3; карточки открываются независимо друг от друга.
 */
export function FaqCard({ question, answer, index, style }: FaqCardProps) {
  const [open, setOpen] = useState(false);
  const baseId = useId();
  const buttonId = `${baseId}-q`;
  const panelId = `${baseId}-a`;

  return (
    <li style={style} className="faq-card rounded-[20px] border border-border bg-surface p-6 shadow-soft transition-colors hover:border-primary/40">
      <button
        type="button"
        id={buttonId}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="group flex w-full items-start justify-between gap-4 text-left"
      >
        <span
          className={cn(
            "text-[1.0625rem] font-semibold tracking-[-0.015em] transition-colors",
            open ? "text-primary" : "text-ink group-hover:text-primary",
          )}
        >
          {question}
        </span>
        <span className="flex shrink-0 items-center gap-3">
          <span aria-hidden className="mt-0.5 font-mono text-[0.75rem] font-normal text-primary">
            {String(index + 1).padStart(2, "0")}
          </span>
          <span
            aria-hidden
            className={cn(
              "grid size-7 place-items-center rounded-full border transition-all duration-300",
              open ? "rotate-45 border-primary bg-primary text-white" : "border-border-strong text-ink-secondary",
            )}
          >
            <Plus className="size-4" strokeWidth={2} />
          </span>
        </span>
      </button>
      <div
        id={panelId}
        role="region"
        aria-labelledby={buttonId}
        data-open={open}
        className="faq-answer"
      >
        <div className="overflow-hidden">
          <p className="pt-3 text-[0.9375rem] leading-relaxed text-ink-secondary">{answer}</p>
        </div>
      </div>
    </li>
  );
}
