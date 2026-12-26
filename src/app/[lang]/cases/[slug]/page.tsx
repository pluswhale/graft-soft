import type { ComponentType } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary } from "@/content";
import { caseSlugs, casePath, loadCase } from "@/content/cases";
import { isLocale, locales } from "@/lib/i18n";
import { caseSchema } from "@/lib/schema";
import { pageMetadata } from "@/lib/seo";
import { fixDashes } from "@/lib/typography";
import { Callout, Decision, Diagram, Metrics, TechStack } from "@/components/case/Blocks";
import { CaseCta } from "@/components/case/CaseCta";
import { CaseHero } from "@/components/case/CaseHero";
import { Chapter } from "@/components/case/Chapter";
import { ChapterRail } from "@/components/case/ChapterRail";
import { Feature, Features } from "@/components/case/Features";
import { Gallery } from "@/components/case/Gallery";
import { VideoBlock } from "@/components/case/VideoBlock";
import { JsonLd } from "@/components/seo/JsonLd";

/**
 * Типографика для строковых пропсов компонентов MDX (title, label, text…):
 * тире не переносится на новую строку. children и элементы не трогаем —
 * прозу чинят обёртки тегов в mdx-components.tsx.
 */
function withFixedTextProps<P extends object>(Component: ComponentType<P>): ComponentType<P> {
  function FixedComponent(props: P) {
    const fixed: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(props)) {
      if (typeof value === "string") {
        fixed[key] = fixDashes(value);
      } else if (Array.isArray(value)) {
        fixed[key] = value.map((item) => (typeof item === "string" ? fixDashes(item) : item));
      } else {
        fixed[key] = value;
      }
    }
    return <Component {...(fixed as P)} />;
  }
  return FixedComponent;
}

const FixedCaseCta = withFixedTextProps(CaseCta);

export function generateStaticParams() {
  return locales.flatMap((lang) => caseSlugs.map((slug) => ({ lang, slug })));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/cases/[slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  if (!isLocale(lang)) return {};
  const loaded = await loadCase(slug, lang);
  if (!loaded) return {};
  const { seo, excerpt, title } = loaded.frontmatter;
  return pageMetadata({
    locale: lang,
    path: `/cases/${slug}`,
    title: seo.title || title,
    description: seo.description || excerpt,
    image: { url: seo.ogImage, alt: title },
    type: "article",
  });
}

export default async function CasePage({ params }: PageProps<"/[lang]/cases/[slug]">) {
  const { lang, slug } = await params;
  if (!isLocale(lang)) notFound();
  const loaded = await loadCase(slug, lang);
  if (!loaded) notFound();
  const { Content, frontmatter: fm } = loaded;
  const dict = getDictionary(lang);
  const copy = dict.caseStudy;
  const newTab = dict.common.newTab;

  const components = {
    Chapter: withFixedTextProps(Chapter),
    Callout: withFixedTextProps(Callout),
    Decision: withFixedTextProps(Decision),
    Diagram: withFixedTextProps(Diagram),
    Feature: withFixedTextProps(Feature),
    Features: withFixedTextProps(Features),
    Metrics: () => <Metrics metrics={fm.metrics} note={fm.metricsNote} label={copy.measured} />,
    TechStack: () => <TechStack technologies={fm.technologies} label={copy.stack} />,
    Video: () =>
      fm.video ? <VideoBlock src={fm.video.src} poster={fm.video.poster} duration={fm.video.duration} label={copy.playVideo} /> : null,
    Gallery: () => <Gallery images={fm.gallery} openLabel={copy.galleryHint} closeLabel={copy.close} />,
    CaseCta: (props: { title: string; text: string; primary: string; secondary: string }) => (
      <FixedCaseCta {...props} demoUrl={fm.demoUrl} newTabLabel={newTab} />
    ),
  };

  return (
    <>
      <CaseHero locale={lang} fm={fm} copy={copy} newTabLabel={newTab} />
      <Content components={components} />
      <ChapterRail label={copy.chapters} />
      <JsonLd data={caseSchema(lang, casePath(lang, slug), fm)} />
    </>
  );
}
