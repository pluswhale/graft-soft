import { getDictionary } from "@/content";
import { casePath, listCases } from "@/content/cases";
import type { CaseStatus } from "@/content/cases/types";
import { locales } from "@/lib/i18n";
import { absoluteUrl, site } from "@/lib/site";

const link = (title: string, path: string, note: string) => `- [${title}](${absoluteUrl(path)}): ${note}`;

const statusNote: Record<CaseStatus, string> = {
  concept: "Concept project, built by the studio without a client.",
  client: "Client project.",
};

export async function GET() {
  const cases = await listCases("en");
  const { meta, services, process, engagement } = getDictionary("en");

  const body = `# ${site.name}

> ${meta.description}

The site is available in Russian and English: replace /en/ with /ru/ in any link below.

## Pages

${locales.map((locale) => link(getDictionary(locale).meta.title, `/${locale}`, getDictionary(locale).meta.description)).join("\n")}

## Services

${[services.featured, ...services.items].map((item) => `- ${item.title}: ${item.text}`).join("\n")}

## Cases

${cases.map((item) => link(item.title, casePath("en", item.slug), `${statusNote[item.status]} ${item.excerpt}`)).join("\n")}

## How we work

${process.steps.map((step, index) => `${index + 1}. ${step.title}: ${step.text}`).join("\n")}

Formats: ${engagement.models.map((model) => `${model.title} (${model.text})`).join(" ")}
${engagement.note}

## Contact

- [Telegram](${site.telegram}): introductory call or process audit
`;

  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
