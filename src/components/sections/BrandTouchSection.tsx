import type { Dictionary } from "@/content/types";
import { reveal } from "@/lib/motion";
import { Container } from "@/components/ui/Container";
import { BrandTouchLines } from "./BrandTouchLines";
import { ArrowUpRight, Send, Star } from "lucide-react";

type BrandTouchSectionProps = {
  brandTouch: Dictionary["brandTouch"];
  newTabLabel: string;
};

/**
 * Фирменный штрих — центрированный скролл-манифест,
 * вращающаяся «печать» и бегущая строка стикеров-ссылок.
 * Референс: variant #4 (BrandTouchSection).
 */
export function BrandTouchSection({ brandTouch, newTabLabel }: BrandTouchSectionProps) {
  return (
    <section id="manifesto" aria-labelledby="brand-touch-title" className="section-space relative overflow-hidden">
      <Container>
        {/* Eyebrow по центру, как в референсе variant #4 (общий Eyebrow не меняли) */}
        <p className="text-center font-mono text-[0.75rem] uppercase tracking-[0.12em] text-ink-secondary">
          {brandTouch.eyebrow}
        </p>
        <h2 id="brand-touch-title" className="sr-only">
          {brandTouch.eyebrow}
        </h2>

        <div className="mx-auto mt-10 max-w-6xl" {...reveal()}>
          <BrandTouchLines lines={brandTouch.lines} accentWord={brandTouch.accentWord} />
        </div>

        <div className="relative mx-auto mt-12 flex w-fit items-center gap-4" aria-hidden>
          <span className="brand-stamp grid size-20 place-items-center rounded-full border-2 border-dashed border-primary/40 text-primary">
            <Star className="size-8 fill-primary/20" />
          </span>
        </div>

        <div className="marquee mt-14">
          <div className="integrations-mask">
            <div className="marquee-track marquee-track--slow">
              {[...brandTouch.stickers, ...brandTouch.stickers].map((sticker, index) => (
                <a
                  key={`${sticker.label}-${index}`}
                  href={sticker.href}
                  target={sticker.external ? "_blank" : undefined}
                  rel={sticker.external ? "noopener noreferrer" : undefined}
                  data-cursor="button"
                  className="sticker"
                  tabIndex={index >= brandTouch.stickers.length ? -1 : undefined}
                  aria-hidden={index >= brandTouch.stickers.length}
                >
                  {sticker.external ? (
                    <Send aria-hidden className="size-3.5" />
                  ) : (
                    <ArrowUpRight aria-hidden className="size-3.5" />
                  )}
                  {sticker.label}
                  {sticker.external ? <span className="sr-only">({newTabLabel})</span> : null}
                </a>
              ))}
            </div>
          </div>
        </div>
        <p className="mt-6 text-center text-[0.8125rem] text-ink-muted">{brandTouch.stickersTitle}</p>
      </Container>
    </section>
  );
}
