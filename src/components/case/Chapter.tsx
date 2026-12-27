import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/cn";
import { reveal } from "@/lib/motion";
import { Container } from "@/components/ui/Container";

type ChapterProps = {
  id: string;
  index: string;
  label: string;
  title: string;
  layout?: "split" | "statement" | "wide";
  tone?: "light" | "accent";
  children: ReactNode;
};

function ChapterLabel({ index, label }: { index: string; label: string }) {
  return (
    <p className="font-mono text-[0.75rem] uppercase tracking-[0.14em] text-ink-secondary">
      <span className="text-primary">[{index}]</span> {label}
    </p>
  );
}

function WordReveal({ text }: { text: string }) {
  const words = text.split(" ");
  return (
    <span className="word-reveal">
      {words.map((word, i) => (
        <span key={i} style={{ "--w": (i / words.length).toFixed(3) } as CSSProperties}>
          {word}{" "}
        </span>
      ))}
    </span>
  );
}

export function Chapter({ id, index, label, title, layout = "split", tone = "light", children }: ChapterProps) {
  const accent = tone === "accent";

  if (layout === "statement") {
    return (
      <section id={id} data-chapter={index} data-label={label} aria-labelledby={`${id}-title`} className="relative surface-dusk">
        {/* На мобильных пин выключен: липкий экран h-svh оставлял ~2 экрана пустого
            градиента в узком viewport. Задача «pin» ниже вьюпорта MotionRuntime
            считает scroll-сценой «pass», поэтому word-reveal продолжает работать. */}
        <div data-scene="pin" className="relative py-[clamp(5rem,3rem+7vw,10rem)] lg:h-[220vh] lg:py-0">
          <div className="relative flex flex-col justify-center overflow-hidden lg:sticky lg:top-0 lg:h-svh">
            <Container className="relative">
              <ChapterLabel index={index} label={label} />
              <h2
                id={`${id}-title`}
                className="mt-8 max-w-[18ch] text-[clamp(2.5rem,1rem+5.2vw,7.5rem)] font-semibold leading-[0.98] tracking-[-0.05em]"
              >
                <WordReveal text={title} />
              </h2>
            </Container>
          </div>
        </div>
        <Container className="relative pb-[clamp(5rem,3rem+7vw,10rem)]">
          <div className="case-prose grid gap-6 lg:ml-auto lg:w-7/12 lg:grid-cols-1" {...reveal()}>
            {children}
          </div>
        </Container>
      </section>
    );
  }

  if (layout === "wide") {
    return (
      <section
        id={id}
        data-chapter={index}
        data-label={label}
        aria-labelledby={`${id}-title`}
        className={cn("section-space relative", accent ? "surface-pearl" : "border-t border-border")}
      >
        <Container>
          <header className="max-w-[56rem]" {...reveal()}>
            <ChapterLabel index={index} label={label} />
            <h2 id={`${id}-title`} className="mt-6 text-heading font-semibold">
              {title}
            </h2>
          </header>
          <div className="case-prose mt-14 min-w-0 lg:mt-20">{children}</div>
        </Container>
      </section>
    );
  }

  return (
    <section
      id={id}
      data-chapter={index}
      data-label={label}
      aria-labelledby={`${id}-title`}
      className={cn("section-space relative", accent ? "surface-pearl" : "border-t border-border")}
    >
      <Container>
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
          <header className="lg:col-span-4">
            <div className="lg:sticky lg:top-16" {...reveal()}>
              <ChapterLabel index={index} label={label} />
              <h2
                id={`${id}-title`}
                className="mt-6 text-heading font-semibold"
              >
                {title}
              </h2>
            </div>
          </header>
          <div className="case-prose min-w-0 lg:col-span-8" {...reveal(120)}>
            {children}
          </div>
        </div>
      </Container>
    </section>
  );
}
