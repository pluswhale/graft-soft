import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { casePath } from "@/content/cases";
import type { CaseFrontmatter } from "@/content/cases/types";
import type { CaseStudyCopy } from "@/content/types";
import type { Locale } from "@/lib/i18n";
import { reveal } from "@/lib/motion";
import { Button } from "@/components/ui/Button";

type FeaturedCaseProps = {
  locale: Locale;
  item: CaseFrontmatter;
  copy: CaseStudyCopy;
  newTabLabel: string;
};

export function FeaturedCase({ locale, item, copy, newTabLabel }: FeaturedCaseProps) {
  const href = casePath(locale, item.slug);
  return (
    <article
      aria-labelledby={`featured-${item.slug}`}
      className="relative mt-14 overflow-hidden rounded-[2rem] bg-night text-white lg:mt-20"
      {...reveal()}
    >
      <div aria-hidden className="pointer-events-none absolute -top-40 -left-40 size-[36rem] rounded-full bg-primary/30 blur-[120px]" />
      <div className="relative grid lg:grid-cols-12">
        <div className="flex flex-col p-7 sm:p-10 lg:col-span-5 lg:p-14">
          <div className="flex flex-wrap items-center gap-3 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-white/60">
            <span>[ {copy.featured.eyebrow} ]</span>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/[0.06] px-3 py-1 font-sans text-[0.75rem] font-semibold normal-case tracking-normal text-white">
              <span aria-hidden className="size-1.5 rounded-full bg-mint" />
              {item.status === "concept" ? copy.conceptBadge : copy.clientBadge}
            </span>
          </div>
          <h3 id={`featured-${item.slug}`} className="mt-8 text-[clamp(2rem,1.3rem+2.4vw,3.5rem)] font-semibold leading-[1] tracking-[-0.045em]">
            <Link href={href} className="after:absolute after:inset-0 lg:after:content-none">
              {item.title}
            </Link>
          </h3>
          <p className="mt-5 text-lead text-white/70">{item.excerpt}</p>
          <ul className="mt-6 flex flex-wrap gap-2">
            {item.tags.map((tag) => (
              <li key={tag} className="rounded-full border border-white/15 px-3 py-1 font-mono text-[0.75rem] text-white/70">
                {tag}
              </li>
            ))}
          </ul>
          <div className="relative z-10 mt-10 flex flex-wrap gap-3 lg:mt-auto lg:pt-10">
            <Button href={href} variant="inverse">
              {copy.featured.cta}
            </Button>
            {item.demoUrl ? (
              <Button href={item.demoUrl} external newTabLabel={newTabLabel} variant="outline-dark">
                {copy.openDemo}
              </Button>
            ) : null}
          </div>
        </div>
        <Link
          href={href}
          tabIndex={-1}
          aria-hidden
          data-cursor="button"
          className="group relative block min-h-[18rem] overflow-hidden lg:col-span-7 lg:min-h-[34rem]"
        >
          <div aria-hidden className="absolute inset-0 bg-[radial-gradient(70%_80%_at_80%_20%,rgb(49_94_251/0.35),transparent_70%)]" />
          <div data-parallax="0.06" className="depth-layer absolute top-10 left-8 w-[135%] sm:top-14 sm:left-12 lg:top-16 lg:left-14">
            <div className="relative aspect-[16/10] overflow-hidden rounded-xl border border-white/15 shadow-[0_40px_100px_-30px_rgb(0_0_0/0.6)] transition-transform duration-[1.4s] ease-[var(--ease-expo)] group-hover:-translate-y-2">
              <Image
                src={(item.hero ?? item.cover).src}
                alt=""
                fill
                sizes="(min-width: 1024px) 70vw, 130vw"
                className="object-cover object-left-top"
              />
            </div>
          </div>
          <span className="absolute right-6 bottom-6 flex size-14 items-center justify-center rounded-full bg-white text-ink shadow-float transition-transform duration-500 ease-[var(--ease-expo)] group-hover:-translate-y-1 group-hover:translate-x-1">
            <ArrowUpRight aria-hidden className="size-6" />
          </span>
        </Link>
      </div>
    </article>
  );
}
