"use client";

import { useState, type TouchEvent, type KeyboardEvent } from "react";
import { ArrowLeft, ArrowRight, Database, Minus, Plus } from "lucide-react";
import type { Dictionary } from "@/content/types";
import { cn } from "@/lib/cn";
import { reveal } from "@/lib/motion";
import { Container } from "@/components/ui/Container";

/**
 * 09_Before_After — блок «Было и стало» в виде книги-ридера:
 * страницы с примерами «что и как мы делаем» перелистываются пагинацией,
 * как в настоящей книге (задание Паши, шаг №4).
 */
export function BeforeAfterSection({ beforeAfter }: { beforeAfter: Dictionary["beforeAfter"] }) {
  const pages = beforeAfter.pages;
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState<"next" | "prev">("next");
  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  const turn = (delta: 1 | -1) => {
    const next = index + delta;
    if (next < 0 || next >= pages.length) return;
    setDirection(delta === 1 ? "next" : "prev");
    setIndex(next);
  };

  const openPage = (target: number) => {
    if (target === index) return;
    setDirection(target > index ? "next" : "prev");
    setIndex(target);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      turn(1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      turn(-1);
    }
  };

  const onTouchStart = (event: TouchEvent<HTMLElement>) => {
    setTouchStartX(event.touches[0]?.clientX ?? null);
  };

  const onTouchEnd = (event: TouchEvent<HTMLElement>) => {
    if (touchStartX === null) return;
    const deltaX = (event.changedTouches[0]?.clientX ?? touchStartX) - touchStartX;
    setTouchStartX(null);
    if (Math.abs(deltaX) < 48) return;
    turn(deltaX < 0 ? 1 : -1);
  };

  const page = pages[index];
  const leftStack = Math.min(3, index);
  const rightStack = Math.min(3, pages.length - 1 - index);
  const reader = beforeAfter.reader;

  return (
    <section id="beforeafter" aria-labelledby="before-after-title" className="section-space bg-night text-white">
      <Container>
        <div className="mx-auto max-w-3xl text-center" {...reveal()}>
          <p className="font-mono text-[0.75rem] uppercase tracking-[0.12em] text-mint">
            <span aria-hidden className="mr-3 inline-block h-px w-8 bg-mint align-middle" />
            {beforeAfter.eyebrow}
          </p>
          <h2 id="before-after-title" className="mt-6 text-heading font-semibold text-white">
            {beforeAfter.title} <span className="before-after-marker-dark">{beforeAfter.titleHighlight}</span>
          </h2>
          <div className="mt-6 grid gap-4">
            {beforeAfter.paragraphs.map((paragraph) => (
              <p key={paragraph.slice(0, 24)} className="text-[1rem] leading-relaxed text-white/65">
                {paragraph}
              </p>
            ))}
            <p className="text-lead font-medium text-white">
              <span className="before-after-resolve-dark">{beforeAfter.resolve}</span> {beforeAfter.resolveText}
            </p>
          </div>
        </div>

        <div className="mx-auto mt-14 max-w-3xl lg:mt-16" {...reveal(140)}>
          <div
            className="ba-scene relative"
            tabIndex={0}
            onKeyDown={onKeyDown}
            aria-label={beforeAfter.eyebrow}
          >
            <div aria-hidden className="pointer-events-none absolute inset-y-5 inset-x-0">
              {Array.from({ length: leftStack }).map((_, offset) => (
                <span
                  key={`left-${offset}`}
                  className="absolute inset-0 rounded-[28px] border border-white/10 bg-white/[0.02]"
                  style={{ transform: `translateX(${(offset + 1) * -10}px) scale(${1 - (offset + 1) * 0.012})` }}
                />
              ))}
              {Array.from({ length: rightStack }).map((_, offset) => (
                <span
                  key={`right-${offset}`}
                  className="absolute inset-0 rounded-[28px] border border-white/10 bg-white/[0.02]"
                  style={{ transform: `translateX(${(offset + 1) * 10}px) scale(${1 - (offset + 1) * 0.012})` }}
                />
              ))}
            </div>

            <article
              key={index}
              data-dir={direction}
              onTouchStart={onTouchStart}
              onTouchEnd={onTouchEnd}
              className="ba-page relative z-10 rounded-[28px] border border-white/10 bg-white/[0.04] p-7 shadow-[0_24px_60px_-32px_rgb(0_0_0/0.7)] sm:p-10"
            >
              <div className="flex items-baseline justify-between gap-4">
                <p className="font-mono text-[0.6875rem] uppercase tracking-[0.16em] text-mint">{page.tag}</p>
                <p aria-hidden className="font-mono text-[0.6875rem] text-white/40">
                  {String(index + 1).padStart(2, "0")} / {String(pages.length).padStart(2, "0")}
                </p>
              </div>
              <h3 className="mt-5 text-[1.25rem] font-bold leading-tight tracking-[-0.02em] text-white sm:text-[1.375rem]">
                {page.title}
              </h3>
              <p className="mt-4 text-[0.9375rem] leading-relaxed text-white/55">{page.text}</p>
              <ul className="mt-7 grid gap-5">
                {page.items.map((item) => (
                  <li key={item.text} className="flex items-start gap-3.5 text-[1rem] leading-snug text-white/85">
                    {item.tone === "minus" ? (
                      <Minus aria-hidden className="mt-1 size-4 shrink-0 text-white/35" />
                    ) : item.tone === "plus" ? (
                      <Plus aria-hidden className="mt-1 size-4 shrink-0 text-mint" />
                    ) : (
                      <span aria-hidden className="mt-[0.6em] size-1.5 shrink-0 rounded-full bg-mint/60" />
                    )}
                    {item.text}
                  </li>
                ))}
              </ul>
              {page.footnote ? (
                <p className="mt-7 border-t border-white/10 pt-5 font-mono text-[0.6875rem] uppercase tracking-[0.12em] text-white/40">
                  {page.footnote}
                </p>
              ) : null}
            </article>
          </div>

          {/* Ридер: пагинация для перелистывания «книги» */}
          <div className="mt-8 flex flex-col items-center gap-5 sm:flex-row sm:justify-between" {...reveal(200)}>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => turn(-1)}
                disabled={index === 0}
                aria-label={reader.prev}
                className="grid size-11 place-items-center rounded-full border border-white/15 bg-white/[0.05] text-white transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-30"
              >
                <ArrowLeft aria-hidden className="size-4" />
              </button>
              <p aria-live="polite" className="font-mono text-[0.75rem] uppercase tracking-[0.12em] text-white/60">
                {reader.page} {index + 1} {reader.of} {pages.length}
              </p>
              <button
                type="button"
                onClick={() => turn(1)}
                disabled={index === pages.length - 1}
                aria-label={reader.next}
                className="grid size-11 place-items-center rounded-full border border-white/15 bg-white/[0.05] text-white transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-30"
              >
                <ArrowRight aria-hidden className="size-4" />
              </button>
            </div>
            <div className="flex items-center gap-1.5" role="group" aria-label={reader.page}>
              {pages.map((_, pageNumber) => (
                <button
                  key={pageNumber}
                  type="button"
                  onClick={() => openPage(pageNumber)}
                  aria-label={`${reader.page} ${pageNumber + 1}`}
                  aria-current={pageNumber === index ? "page" : undefined}
                  className={cn(
                    "grid size-9 place-items-center rounded-xl border font-mono text-[0.75rem] transition",
                    pageNumber === index
                      ? "border-primary bg-primary text-white"
                      : "border-white/15 bg-white/[0.04] text-white/60 hover:bg-white/10 hover:text-white",
                  )}
                >
                  {pageNumber + 1}
                </button>
              ))}
            </div>
          </div>
          <p aria-hidden className="mt-3 text-center font-mono text-[0.6875rem] uppercase tracking-[0.12em] text-white/35 sm:hidden">
            {reader.swipeHint} ← →
          </p>
        </div>

        <div
          className="mx-auto mt-6 flex max-w-3xl items-center gap-4 rounded-[20px] border border-white/10 bg-white/[0.04] p-5"
          {...reveal(240)}
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-mint/15 text-mint">
            <Database aria-hidden className="size-5" />
          </span>
          <p className="text-[0.9375rem] leading-snug">
            <strong className="font-semibold text-white">{beforeAfter.base.title}</strong>
            <span className="block text-white/55">{beforeAfter.base.text}</span>
          </p>
        </div>
      </Container>
    </section>
  );
}
