import type { Metadata } from "next";
import { defaultLocale, type Locale, localeMeta, locales } from "./i18n";
import { absoluteUrl, site } from "./site";

/** Absolute hreflang URLs for a path without its locale prefix, e.g. "/cases/cost-forge". */
export function languageUrls(path: string) {
  return {
    ...Object.fromEntries(locales.map((locale) => [locale, absoluteUrl(`/${locale}${path}`)])),
    "x-default": absoluteUrl(`/${defaultLocale}${path}`),
  };
}

type PageSeo = {
  locale: Locale;
  /** Path without the locale prefix: "" for the home page. */
  path: string;
  title: string;
  description: string;
  image?: { url: string; alt: string };
  type?: "website" | "article";
};

export function pageMetadata({ locale, path, title, description, image, type = "website" }: PageSeo): Metadata {
  const url = absoluteUrl(`/${locale}${path}`);
  const { url: imageUrl, alt } = image ?? { url: "/og.png", alt: site.name };

  return {
    title,
    description,
    alternates: { canonical: url, languages: languageUrls(path) },
    openGraph: {
      type,
      url,
      siteName: site.name,
      title,
      description,
      locale: localeMeta[locale].openGraph,
      alternateLocale: locales.filter((item) => item !== locale).map((item) => localeMeta[item].openGraph),
      images: [{ url: imageUrl, width: 1200, height: 630, alt }],
    },
    twitter: { card: "summary_large_image", title, description, images: [imageUrl] },
  };
}
