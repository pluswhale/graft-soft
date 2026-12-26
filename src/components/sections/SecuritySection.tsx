import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { casePath } from "@/content/cases";
import type { Dictionary } from "@/content/types";
import type { Locale } from "@/lib/i18n";
import { reveal } from "@/lib/motion";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { ContourDiagram } from "@/components/visuals/ContourDiagram";

type SecuritySectionProps = {
  security: Dictionary["security"];
  locale: Locale;
};

const textLink =
  "inline-flex min-h-11 items-center gap-1.5 font-semibold underline decoration-violet/40 underline-offset-[6px] transition-colors hover:decoration-violet";

export function SecuritySection({ security, locale }: SecuritySectionProps) {
  return (
    <section id="security" aria-labelledby="security-title" className="section-space relative">
      <Container>
        <SectionHeading id="security-title" eyebrow={security.eyebrow} title={security.title} lead={security.lead} />

        <div className="mt-14 lg:mt-20" {...reveal(80)}>
          <ContourDiagram diagram={security.diagram} />
        </div>

        <ul className="mt-14 grid gap-x-10 gap-y-9 sm:grid-cols-2 lg:mt-20 lg:grid-cols-4">
          {security.items.map((item, index) => (
            <li key={item.title} className="border-t border-border-strong pt-5" {...reveal(index * 80)}>
              <h3 className="text-[1.125rem] font-semibold tracking-[-0.025em]">{item.title}</h3>
              <p className="mt-2.5 text-[0.9375rem] leading-relaxed text-ink-secondary">{item.note}</p>
            </li>
          ))}
        </ul>

        <div className="mt-10 flex flex-wrap gap-x-8 gap-y-1 text-[0.9375rem]">
          <a href="#contact" className={textLink}>
            {security.trustLink}
          </a>
          {security.cases.map((item) => (
            <Link key={item.slug} href={casePath(locale, item.slug)} className={textLink}>
              {item.title}
              <ArrowUpRight aria-hidden className="size-4 text-violet" />
            </Link>
          ))}
        </div>
      </Container>
    </section>
  );
}
