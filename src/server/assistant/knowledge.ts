import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { getDictionary } from "@/content";
import { casePath, listCases } from "@/content/cases";
import type { CaseFrontmatter } from "@/content/cases/types";
import type { SectionId } from "@/content/types";
import { type Locale, localePath } from "@/lib/i18n";
import { site } from "@/lib/site";

const list = (items: string[]) => items.map((item) => `- ${item}`).join("\n");

const titled = ({ title, text }: { title: string; text: string }) => `${title}: ${text}`;

const section = (title: string, link: string, ...parts: string[]) => `## ${title}\nLink: ${link}\n${parts.join("\n")}`;

async function caseText(locale: Locale, fm: CaseFrontmatter) {
  const file = await readFile(join(process.cwd(), "src/content/cases", `${fm.slug}.${locale}.mdx`), "utf8");
  const body = file
    .replace(/^---\n[\s\S]*?\n---\n/, "")
    .replace(/<(?:Diagram|CaseCta)\b[\s\S]*?\/>/g, "")
    .replace(/<(?:Chapter|Feature|Decision)\b[^>]*?\btitle="([^"]*)"[^>]*>/g, "$1:")
    .replace(/<[^>]+>/g, "")
    .replace(/\n{2,}/g, "\n")
    .trim();
  return section(
    fm.title,
    casePath(locale, fm.slug),
    fm.status === "concept"
      ? "Status: concept project built by the studio. There was no client."
      : "Status: client project.",
    fm.demoUrl ? `Demo: ${fm.demoUrl}` : "",
    fm.excerpt,
    list(fm.metrics.map(({ value, label }) => `${label}: ${value}`)),
    fm.metricsNote ?? "",
    body,
  );
}

async function buildKnowledge(locale: Locale): Promise<string> {
  const dict = getDictionary(locale);
  const link = (id: SectionId) => localePath(locale, id);
  const { studio, services, integrations, process: work, stages, team, security, pricing, contact, faq, hero, privacy } = dict;
  const cases = await listCases(locale);

  return [
    section(site.name, localePath(locale), dict.meta.description, hero.lead, list(hero.systems)),
    section(
      studio.title,
      link("studio"),
      studio.statement,
      titled(studio.approach),
      list(studio.principles.map(titled)),
    ),
    section(
      services.title,
      link("services"),
      services.lead,
      list([services.featured, ...services.items].map((item) => `${titled(item)} (${item.tags.join(", ")})`)),
      list(Object.values(hero.map.nodes).map((node) => `${node.title}: ${node.description} ${node.bullets.join("; ")}`)),
    ),
    section(integrations.title, link("integrations"), integrations.lead, [...integrations.stacks, ...integrations.brands].join(", ")),
    section(work.title, link("process"), work.lead, list(work.steps.map((step) => `${titled(step)} ${work.outputLabel}: ${step.output}`))),
    section(
      stages.title,
      link("stages"),
      stages.lead,
      list(
        stages.items.map(
          (item) => `${item.title} (${item.duration}): ${item.description} ${[...item.bullets, ...item.deliverables].join("; ")}`,
        ),
      ),
    ),
    section(
      team.title,
      link("team"),
      team.lead,
      titled(team.leadRole),
      list(Object.values(team.roles).map(titled)),
      team.constants.title,
      list(team.constants.items),
    ),
    section(
      security.title,
      link("security"),
      security.lead,
      list(security.items.map((item) => `${item.title}: ${item.note}`)),
      list(security.facts.map((fact) => `${fact.key}: ${fact.value}`)),
    ),
    section(
      pricing.title,
      link("pricing"),
      pricing.lead,
      titled(pricing.call),
      list(
        pricing.steps.map(
          (step) => `${titled(step)} ${step.items.join("; ")}. ${step.payment}.${step.optional ? ` ${step.optional}.` : ""}`,
        ),
      ),
      pricing.excluded.title,
      list(pricing.excluded.items),
      pricing.promise,
    ),
    section(
      contact.title,
      link("contact"),
      contact.lead,
      contact.ctaNote,
      `Telegram: ${site.telegram}`,
      contact.prepareTitle,
      list(contact.prepare),
    ),
    section(faq.title, link("faq"), ...faq.items.map((item) => `${item.question}\n${item.answer}`)),
    section(
      privacy.title,
      `/${locale}/privacy`,
      privacy.lead,
      ...privacy.sections.map((item) => `${item.title}: ${item.paragraphs.join(" ")}`),
    ),
    ...(await Promise.all(cases.map((item) => caseText(locale, item)))),
  ].join("\n\n");
}

const cache = new Map<Locale, Promise<string>>();

export function getKnowledge(locale: Locale): Promise<string> {
  let knowledge = cache.get(locale);
  if (!knowledge) {
    knowledge = buildKnowledge(locale);
    cache.set(locale, knowledge);
  }
  return knowledge;
}
