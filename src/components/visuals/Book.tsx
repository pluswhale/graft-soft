"use client";

import { ArrowLeft, ArrowRight, Minus, Plus } from "lucide-react";
import { type KeyboardEvent, type MouseEvent, type TouchEvent, useRef, useState } from "react";
import type { Dictionary, ReaderBookPage } from "@/content/types";
import { cn } from "@/lib/cn";

type BookProps = {
  pages: ReaderBookPage[];
  label: string;
  reader: Dictionary["beforeAfter"]["reader"];
};

type Side = "left" | "right";

const SPREAD = "(min-width: 64rem)";

function Page({ page, number, side, visible }: { page: ReaderBookPage; number: number; side: Side; visible: boolean }) {
  return (
    <article data-side={side} aria-hidden={!visible} className="book-page px-6 pb-5 pt-7 sm:px-10 sm:pb-7 sm:pt-10">
      <p className="text-[0.9375rem] font-semibold text-primary">{page.tag}</p>
      <h3 className="mt-3 text-[clamp(1.5rem,1.2rem+1vw,2.125rem)] font-semibold leading-[1.1] tracking-[-0.04em]">{page.title}</h3>
      <p className="mt-3 text-[1rem] leading-relaxed text-ink-secondary">{page.text}</p>
      <ul className="mt-6 border-t border-border">
        {page.items.map((item) => (
          <li key={item.text} className="flex gap-3 border-b border-border py-3 text-[1rem] leading-snug">
            {item.tone === "minus" ? (
              <Minus aria-hidden className="mt-0.5 size-4 shrink-0 text-ink-muted" />
            ) : (
              <Plus aria-hidden className="mt-0.5 size-4 shrink-0 text-violet" />
            )}
            {item.text}
          </li>
        ))}
      </ul>
      {page.footnote ? <p className="mt-5 text-[0.875rem] leading-snug text-ink-secondary">{page.footnote}</p> : null}
      <p aria-hidden className={cn("mt-auto pt-6 text-[0.875rem] tabular-nums text-ink-muted", side === "right" && "text-right")}>
        {number}
      </p>
    </article>
  );
}

export function Book({ pages, label, reader }: BookProps) {
  const [current, setCurrent] = useState(0);
  const touchX = useRef<number | null>(null);
  const spread = Math.floor(current / 2);
  const leaves = pages.length / 2 - 1;

  const turn = (direction: 1 | -1) => {
    setCurrent((page) => {
      const wide = window.matchMedia(SPREAD).matches;
      const target = wide ? (Math.floor(page / 2) + direction) * 2 : page + direction;
      return target < 0 || target >= pages.length ? page : target;
    });
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "ArrowRight") turn(1);
    else if (event.key === "ArrowLeft") turn(-1);
    else return;
    event.preventDefault();
  };

  const onPageClick = (event: MouseEvent<HTMLDivElement>) => {
    if (window.getSelection()?.toString()) return;
    const { left, width } = event.currentTarget.getBoundingClientRect();
    turn(event.clientX > left + width / 2 ? 1 : -1);
  };

  const onTouchEnd = (event: TouchEvent) => {
    if (touchX.current === null) return;
    const shift = event.changedTouches[0].clientX - touchX.current;
    touchX.current = null;
    if (Math.abs(shift) > 48) turn(shift < 0 ? 1 : -1);
  };

  const arrow =
    "pearl-fill grid size-14 place-items-center rounded-full transition-opacity duration-300 disabled:pointer-events-none disabled:opacity-35";

  return (
    <div role="group" aria-roledescription={label} aria-label={label} onKeyDown={onKeyDown}>
      <div
        onClick={onPageClick}
        onTouchStart={(event) => {
          touchX.current = event.touches[0].clientX;
        }}
        onTouchEnd={onTouchEnd}
        className="cursor-pointer"
      >
        <div className="book book--spread hidden px-3 lg:block">
          <div className="book-block">
            <div className="col-start-1 row-start-1">
              <Page page={pages[0]} number={1} side="left" visible={spread === 0} />
            </div>
            <div className="col-start-2 row-start-1">
              <Page page={pages[pages.length - 1]} number={pages.length} side="right" visible={spread === leaves} />
            </div>
            {Array.from({ length: leaves }, (_, leaf) => {
              const front = leaf * 2 + 1;
              const turned = spread > leaf;
              return (
                <div
                  key={front}
                  data-turned={turned}
                  className="book-leaf col-start-2 row-start-1 grid"
                  style={{ "--z": `${turned ? leaf + 1 : leaves - leaf}px` }}
                >
                  <Page page={pages[front]} number={front + 1} side="right" visible={spread === leaf} />
                  <Page page={pages[front + 1]} number={front + 2} side="left" visible={spread === leaf + 1} />
                </div>
              );
            })}
          </div>
        </div>

        <div className="book book--single overflow-x-clip pb-3 lg:hidden">
          <div className="book-block">
            {pages.map((page, index) => (
              <div
                key={page.title}
                data-turned={current > index}
                className="book-leaf grid"
                style={{ "--z": `${pages.length - index}px` }}
              >
                <Page page={page} number={index + 1} side="right" visible={current === index} />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-8 flex items-center justify-center gap-4">
        <button type="button" onClick={() => turn(-1)} disabled={current === 0} aria-label={reader.prev} className={arrow}>
          <ArrowLeft aria-hidden className="size-5" strokeWidth={1.75} />
        </button>
        <button
          type="button"
          onClick={() => turn(1)}
          disabled={current === pages.length - 1}
          aria-label={reader.next}
          className={cn(arrow, spread === leaves && "lg:pointer-events-none lg:opacity-35")}
        >
          <ArrowRight aria-hidden className="size-5" strokeWidth={1.75} />
        </button>
      </div>
      <p role="status" className="sr-only">
        {`${reader.page} ${current + 1} ${reader.of} ${pages.length}`}
      </p>
    </div>
  );
}
