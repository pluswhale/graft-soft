import { ArrowUpRight, Send } from "lucide-react";
import type { Dictionary } from "@/content/types";
import { reveal } from "@/lib/motion";
import { Container } from "@/components/ui/Container";

type BrandTouchSectionProps = {
  brandTouch: Dictionary["brandTouch"];
  newTabLabel: string;
};

export function BrandTouchSection({ brandTouch, newTabLabel }: BrandTouchSectionProps) {
  return (
    <section id="manifesto" aria-labelledby="brand-touch-title" className="section-space relative overflow-hidden">
      <Container>
        <h2 id="brand-touch-title" className="text-[0.9375rem] font-medium text-ink-secondary">
          {brandTouch.eyebrow}
        </h2>
        <ul className="mt-6 border-t border-border-strong">
          {brandTouch.lines.map((line, index) => (
            <li
              key={line.text}
              className="flex flex-col gap-2 border-b border-border-strong py-6 md:flex-row md:items-center md:gap-8 md:py-8"
              {...reveal(index * 90)}
            >
              <p className="text-[clamp(1.75rem,0.9rem+3.1vw,3.75rem)] font-semibold leading-[1.04] tracking-[-0.045em]">{line.text}</p>
              <span aria-hidden className="hidden h-px min-w-8 flex-1 bg-[linear-gradient(to_right,#c3b1f3,var(--color-pearl))] md:block" />
              <p className="text-[1.0625rem] text-ink-secondary md:max-w-[12rem] md:text-right lg:text-[1.25rem] lg:leading-snug">{line.answer}</p>
            </li>
          ))}
        </ul>
        <p className="mt-10 max-w-[22ch] text-[clamp(1.375rem,1.1rem+1vw,2rem)] font-medium leading-snug tracking-[-0.03em] md:ml-auto md:text-right">
          <span className="text-iridescent">{brandTouch.finale}</span>
        </p>
      </Container>

      <nav aria-label={brandTouch.stickersTitle} className="marquee mt-12 lg:mt-16">
        <div className="integrations-mask">
          <div className="marquee-track marquee-track--slow">
            {[...brandTouch.stickers, ...brandTouch.stickers].map((sticker, index) => {
              const copy = index >= brandTouch.stickers.length;
              const Icon = sticker.external ? Send : ArrowUpRight;
              return (
                <a
                  key={`${sticker.label}-${index}`}
                  href={sticker.href}
                  target={sticker.external ? "_blank" : undefined}
                  rel={sticker.external ? "noopener noreferrer" : undefined}
                  data-cursor="button"
                  className="sticker"
                  tabIndex={copy ? -1 : undefined}
                  aria-hidden={copy}
                >
                  {sticker.label}
                  <Icon aria-hidden className="size-4 text-violet" strokeWidth={1.75} />
                  {sticker.external ? <span className="sr-only">({newTabLabel})</span> : null}
                </a>
              );
            })}
          </div>
        </div>
      </nav>
    </section>
  );
}
