import { ArrowLeft } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { CaseFrontmatter } from "@/content/cases/types";
import type { CaseStudyCopy } from "@/content/types";
import type { Locale } from "@/lib/i18n";
import { reveal } from "@/lib/motion";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";

type CaseHeroProps = {
  locale: Locale;
  fm: CaseFrontmatter;
  copy: CaseStudyCopy;
  newTabLabel: string;
};

export function CaseHero({ locale, fm, copy, newTabLabel }: CaseHeroProps) {
  const heroImage = fm.hero ?? fm.cover;
  const badge = fm.status === "concept" ? copy.conceptBadge : copy.clientBadge;
  const meta = [
    [copy.industry, fm.industry],
    [copy.services, fm.services.join(" · ")],
    [copy.year, String(fm.year)],
  ];

  return (
    <section id="top" aria-labelledby="case-title" className="relative">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[70vh] hairline-grid [mask-image:linear-gradient(to_bottom,black,transparent)]" />
      <Container className="relative pt-24 lg:pt-16">
        <Link
          href={`/${locale}#cases`}
          className="inline-flex items-center gap-2 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-ink-secondary transition-colors hover:text-ink"
        >
          <ArrowLeft aria-hidden className="size-3.5" />
          {copy.back}
        </Link>

        <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-ink-muted" {...reveal()}>
          <span>[ {copy.caseLabel} {String(fm.order).padStart(2, "0")} ]</span>
          <span className="inline-flex items-center gap-2 rounded-full border border-violet/30 bg-violet/[0.07] px-3 py-1 font-sans text-[0.75rem] font-semibold normal-case tracking-normal text-violet-ink">
            <span aria-hidden className="size-1.5 rounded-full bg-violet" />
            {badge}
          </span>
          <span>{fm.category}</span>
        </div>

        <h1
          id="case-title"
          className="mt-6 max-w-[14ch] text-[clamp(3rem,1rem+8.4vw,10rem)] font-semibold leading-[0.9] tracking-[-0.055em]"
          {...reveal(60)}
        >
          {fm.title}
        </h1>

        <div className="mt-10 grid gap-10 lg:mt-14 lg:grid-cols-12 lg:items-end">
          <p className="max-w-[38rem] text-statement text-ink-secondary lg:col-span-7" {...reveal(120)}>
            {fm.excerpt}
          </p>
          <div className="flex flex-wrap gap-3 lg:col-span-5 lg:justify-end" {...reveal(180)}>
            {fm.demoUrl ? (
              <Button href={fm.demoUrl} external newTabLabel={newTabLabel}>
                {copy.openDemo}
              </Button>
            ) : null}
            {fm.video ? (
              <Button href="#demo" variant="secondary" icon="down">
                {copy.watchVideo}
              </Button>
            ) : null}
          </div>
        </div>

        <dl className="mt-14 grid gap-6 border-t border-border pt-6 sm:grid-cols-3" {...reveal(220)}>
          {meta.map(([label, value]) => (
            <div key={label}>
              <dt className="font-mono text-[0.6875rem] uppercase tracking-[0.12em] text-ink-muted">{label}</dt>
              <dd className="mt-2 text-[0.9375rem] font-medium text-ink">{value}</dd>
            </div>
          ))}
        </dl>
      </Container>

      <div data-scene="pin" className="relative mt-12 h-[130vh] lg:mt-16 lg:h-[170vh]">
        <div className="sticky top-0 flex h-svh items-center justify-center overflow-hidden">
          <div className="scene-expand relative h-full w-full overflow-hidden bg-surface-muted shadow-float">
            <Image
              src={heroImage.src}
              alt={heroImage.alt}
              fill
              priority
              sizes="100vw"
              className="scene-rise scale-[1.12] object-cover object-top [--rise:-60px]"
            />
            <div className="scene-fade-in absolute inset-x-0 bottom-0 bg-gradient-to-t from-canvas via-canvas/85 to-transparent px-6 pb-8 pt-32 sm:px-12 sm:pb-12 lg:pl-28">
              <p className="max-w-[44rem] text-[clamp(1.25rem,1rem+1vw,2rem)] font-semibold leading-snug tracking-[-0.02em] text-ink">
                {heroImage.alt}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
