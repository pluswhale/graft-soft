import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary } from "@/content";
import { caseSlugs, casePath, loadCase } from "@/content/cases";
import { isLocale, localeMeta, locales } from "@/lib/i18n";
import { absoluteUrl, site } from "@/lib/site";
import { Callout, Decision, Diagram, Metrics, TechStack } from "@/components/case/Blocks";
import { CaseCta } from "@/components/case/CaseCta";
import { CaseHero } from "@/components/case/CaseHero";
import { Chapter } from "@/components/case/Chapter";
import { ChapterRail } from "@/components/case/ChapterRail";
import { Feature, Features } from "@/components/case/Features";
import { Gallery } from "@/components/case/Gallery";
import { VideoBlock } from "@/components/case/VideoBlock";


export function generateStaticParams() {
  return locales.flatMap((lang) => caseSlugs.map((slug) => ({ lang, slug })));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/cases/[slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  if (!isLocale(lang)) return {};
  const loaded = await loadCase(slug, lang);
  if (!loaded) return {};
  const { seo, excerpt, title } = loaded.frontmatter;
  const path = casePath(lang, slug);
  return {
    title: seo.title || title,
    description: seo.description || excerpt,
    alternates: {
      canonical: path,
      languages: { ru: casePath("ru", slug), en: casePath("en", slug), "x-default": casePath("ru", slug) },
    },
    openGraph: {
      type: "article",
      url: path,
      siteName: site.name,
      title: seo.title || title,
      description: seo.description || excerpt,
      locale: localeMeta[lang].openGraph,
      images: [{ url: seo.ogImage, width: 1200, height: 630, alt: title }],
    },
    twitter: { card: "summary_large_image", title: seo.title || title, description: seo.description || excerpt, images: [seo.ogImage] },
  };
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
    Chapter,
    Callout,
    Decision,
    Diagram,
    Feature,
    Features,
    Metrics: () => <Metrics metrics={fm.metrics} note={fm.metricsNote} label={copy.measured} />,
    TechStack: () => <TechStack technologies={fm.technologies} label={copy.stack} />,
    Video: () =>
      fm.video ? <VideoBlock src={fm.video.src} poster={fm.video.poster} duration={fm.video.duration} label={copy.playVideo} /> : null,
    Gallery: () => <Gallery images={fm.gallery} openLabel={copy.galleryHint} closeLabel={copy.close} />,
    CaseCta: (props: { title: string; text: string; primary: string; secondary: string }) => (
      <CaseCta {...props} demoUrl={fm.demoUrl} newTabLabel={newTab} />
    ),
  };

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: fm.title,
    headline: fm.seo.title || fm.title,
    description: fm.seo.description || fm.excerpt,
    url: absoluteUrl(casePath(lang, slug)),
    image: absoluteUrl(fm.cover.src),
    inLanguage: lang,
    keywords: fm.tags.join(", "),
    author: { "@type": "Organization", name: site.name, url: site.url },
  };

  return (
    <>
      <CaseHero locale={lang} fm={fm} copy={copy} newTabLabel={newTab} />
      <Content components={components} />
      <ChapterRail label={copy.chapters} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }}
      />
    </>
  );
}
