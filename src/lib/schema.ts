import type { CaseFrontmatter } from "@/content/cases/types";
import { type Locale, locales } from "./i18n";
import { absoluteUrl, site } from "./site";

// Organization, not ProfessionalService: the latter is a LocalBusiness and implies a physical address we do not have.
const organizationId = absoluteUrl("/#organization");
const websiteId = absoluteUrl("/#website");

const graph = (...nodes: Record<string, unknown>[]) => ({ "@context": "https://schema.org", "@graph": nodes });

const organization = {
  "@type": "Organization",
  "@id": organizationId,
  name: site.name,
  url: site.url,
  logo: absoluteUrl("/apple-icon.png"),
  sameAs: [site.telegram],
};

const breadcrumbs = (items: { name: string; url: string }[]) => ({
  "@type": "BreadcrumbList",
  itemListElement: items.map((item, index) => ({ "@type": "ListItem", position: index + 1, name: item.name, item: item.url })),
});

export function homeSchema(description: string) {
  return graph(
    { ...organization, description },
    { "@type": "WebSite", "@id": websiteId, name: site.name, url: site.url, inLanguage: locales, publisher: { "@id": organizationId } },
  );
}

export function caseSchema(locale: Locale, path: string, fm: CaseFrontmatter) {
  const url = absoluteUrl(path);
  return graph(
    organization,
    {
      "@type": "CreativeWork",
      "@id": `${url}#case`,
      name: fm.title,
      description: fm.seo.description || fm.excerpt,
      url,
      image: absoluteUrl(fm.cover.src),
      inLanguage: locale,
      keywords: fm.tags.join(", "),
      author: { "@id": organizationId },
    },
    breadcrumbs([
      { name: site.name, url: absoluteUrl(`/${locale}`) },
      { name: fm.title, url },
    ]),
  );
}
