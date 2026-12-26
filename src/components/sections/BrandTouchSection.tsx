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
        <ul className="mt-8 grid gap-y-8 md:grid-cols-[auto_minmax(0,1fr)] md:gap-x-[clamp(2rem,4vw,4.5rem)] md:gap-y-5 lg:mt-10">
          {brandTouch.lines.map((line, index) => (
            <li
              key={line.text}
              className="grid gap-y-1.5 text-[clamp(1.5rem,0.6rem+2.1vw,3.25rem)] max-md:text-[1.75rem] leading-[1.1] tracking-[-0.045em] md:col-span-2 md:grid-cols-subgrid md:items-baseline"
              {...reveal(index * 90)}
            >
              <p className="font-semibold md:whitespace-nowrap">
                <span className="text-berry">{line.accent}</span> {line.text}
              </p>
              <p className="text-ink-secondary max-md:text-[1.25rem] max-md:tracking-[-0.025em]">{line.answer}</p>
            </li>
          ))}
        </ul>
        <p className="mt-10 text-[clamp(1.25rem,1rem+0.8vw,1.75rem)] font-medium leading-snug tracking-[-0.03em] lg:mt-14">
          <span className="text-iridescent">{brandTouch.finale}</span>
        </p>
      </Container>

      <nav aria-label={brandTouch.stickersTitle} className="marquee mt-10 lg:mt-14">
        <div className="sticker-rail">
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
                  data-tone={(index % brandTouch.stickers.length) % 3}
                  tabIndex={copy ? -1 : undefined}
                  aria-hidden={copy}
                >
                  {sticker.label}
                  <Icon aria-hidden className="size-4" strokeWidth={2.25} />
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
