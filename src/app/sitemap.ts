import type { MetadataRoute } from "next";
import { caseSlugs, casePath } from "@/content/cases";
import { defaultLocale, locales } from "@/lib/i18n";
import { absoluteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const languages = Object.fromEntries(locales.map((locale) => [locale, absoluteUrl(`/${locale}`)]));

  const home = locales.map((locale) => ({
    url: absoluteUrl(`/${locale}`),
    changeFrequency: "monthly" as const,
    priority: locale === defaultLocale ? 1 : 0.8,
    alternates: { languages },
  }));

  const cases = caseSlugs.flatMap((slug) => {
    const caseLanguages = Object.fromEntries(locales.map((locale) => [locale, absoluteUrl(casePath(locale, slug))]));
    return locales.map((locale) => ({
      url: absoluteUrl(casePath(locale, slug)),
      changeFrequency: "monthly" as const,
      priority: 0.7,
      alternates: { languages: caseLanguages },
    }));
  });

  return [...home, ...cases];
}
