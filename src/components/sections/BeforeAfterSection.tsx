import type { Dictionary } from "@/content/types";
import { reveal } from "@/lib/motion";
import { Container } from "@/components/ui/Container";
import { Book } from "@/components/visuals/Book";

export function BeforeAfterSection({ beforeAfter }: { beforeAfter: Dictionary["beforeAfter"] }) {
  return (
    <section id="beforeafter" aria-labelledby="before-after-title" className="section-space relative overflow-x-clip">
      <Container>
        <div className="grid gap-8 lg:grid-cols-12 lg:gap-10" {...reveal()}>
          <h2 id="before-after-title" className="text-heading font-semibold lg:col-span-6">
            {beforeAfter.title} <span className="text-iridescent">{beforeAfter.titleHighlight}</span>
          </h2>
          <div className="grid gap-4 leading-relaxed text-ink-secondary lg:col-span-5 lg:col-start-8">
            {beforeAfter.paragraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
            <p className="font-medium text-ink">
              {beforeAfter.resolve} {beforeAfter.resolveText}
            </p>
          </div>
        </div>
        <div className="mx-auto mt-14 max-w-[72rem] lg:mt-20" {...reveal(100)}>
          <Book pages={beforeAfter.pages} label={beforeAfter.eyebrow} reader={beforeAfter.reader} />
        </div>
      </Container>
    </section>
  );
}
