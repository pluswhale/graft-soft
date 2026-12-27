import type { MDXProps } from "mdx/types";
import type { ComponentType } from "react";
import type { Locale } from "@/lib/i18n";
import { fixDashesDeep } from "@/lib/typography";
import type { CaseFrontmatter } from "./types";

type CaseModule = { default: ComponentType<MDXProps>; frontmatter: unknown };

const sources: Record<string, Record<Locale, () => Promise<CaseModule>>> = {
  "ai-knowledge-assistant": {
    en: () => import("./ai-knowledge-assistant.en.mdx"),
    ru: () => import("./ai-knowledge-assistant.ru.mdx"),
  },
  "ai-floor-planner": {
    en: () => import("./ai-floor-planner.en.mdx"),
    ru: () => import("./ai-floor-planner.ru.mdx"),
  },
  "cost-forge": {
    en: () => import("./cost-forge.en.mdx"),
    ru: () => import("./cost-forge.ru.mdx"),
  },
};

export const caseSlugs = Object.keys(sources);

function assertFrontmatter(value: unknown, file: string): CaseFrontmatter {
  const fm = value as Partial<CaseFrontmatter> | undefined;
  const required: (keyof CaseFrontmatter)[] = ["title", "slug", "excerpt", "status", "cover", "gallery", "seo"];
  const missing = required.filter((key) => fm?.[key] === undefined);
  if (missing.length) throw new Error(`${file}: missing frontmatter ${missing.join(", ")}`);
  return { metrics: [], services: [], technologies: [], tags: [], ...fixDashesDeep(fm) } as CaseFrontmatter;
}

export async function loadCase(slug: string, locale: Locale) {
  const source = sources[slug]?.[locale];
  if (!source) return null;
  const mod = await source();
  return { Content: mod.default, frontmatter: assertFrontmatter(mod.frontmatter, `${slug}.${locale}.mdx`) };
}

export async function listCases(locale: Locale) {
  const cases = await Promise.all(caseSlugs.map((slug) => loadCase(slug, locale)));
  return cases
    .filter((c): c is NonNullable<typeof c> => c !== null)
    .map((c) => c.frontmatter)
    .sort((a, b) => a.order - b.order);
}

export const casePath = (locale: Locale, slug: string) => `/${locale}/cases/${slug}`;
