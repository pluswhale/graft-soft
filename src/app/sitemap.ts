import type { MetadataRoute } from "next";
import { listCases } from "@/content/cases";
import { defaultLocale, locales } from "@/lib/i18n";
import { languageUrls } from "@/lib/seo";
import { absoluteUrl } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const cases = await listCases(defaultLocale);
  const pages = [
    { path: "" },
    { path: "/privacy" },
    ...cases.map(({ slug, cover }) => ({
      path: `/cases/${slug}`,
      images: [absoluteUrl(cover.src)],
    })),
  ];

  return pages.flatMap(({ path, ...rest }) =>
    locales.map((locale) => ({
      url: absoluteUrl(`/${locale}${path}`),
      alternates: { languages: languageUrls(path) },
      ...rest,
    })),
  );
}
