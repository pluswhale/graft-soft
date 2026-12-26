import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary } from "@/content";
import { isLocale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";
import { site } from "@/lib/site";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { OverlayLabel } from "@/components/ui/OverlayLabel";

export async function generateMetadata({ params }: PageProps<"/[lang]/privacy">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const { privacy } = getDictionary(lang);
  return pageMetadata({ locale: lang, path: "/privacy", title: privacy.metaTitle, description: privacy.metaDescription });
}

export default async function PrivacyPage({ params }: PageProps<"/[lang]/privacy">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { privacy, common } = getDictionary(lang);

  return (
    <article className="pb-24 pt-32 lg:pb-32 lg:pt-28">
      <Container>
        <OverlayLabel id="privacy">{privacy.eyebrow}</OverlayLabel>
        <h1 className="mt-2 max-w-[56rem] text-heading font-semibold">{privacy.title}</h1>
        <p className="mt-8 max-w-[40rem] text-lead text-ink-secondary">{privacy.lead}</p>
        <p className="mt-4 text-[0.875rem] text-ink-muted">{privacy.updated}</p>

        <div className="mt-16 border-t border-border-strong">
          {privacy.sections.map((section) => (
            <section
              key={section.title}
              className="grid gap-4 border-b border-border-strong py-10 lg:grid-cols-12 lg:gap-10"
            >
              <h2 className="text-[1.375rem] font-semibold leading-tight tracking-[-0.03em] lg:col-span-4">{section.title}</h2>
              <div className="grid max-w-[42rem] gap-4 leading-relaxed text-ink-secondary lg:col-span-8">
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
                {section.link ? (
                  <a
                    href={section.link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-fit font-semibold text-ink underline decoration-border-strong underline-offset-4 transition-colors hover:decoration-primary"
                  >
                    {section.link.label}
                    <span className="sr-only"> ({common.newTab})</span>
                  </a>
                ) : null}
              </div>
            </section>
          ))}
        </div>

        <div className="mt-12">
          <Button href={site.telegram} external newTabLabel={common.newTab} icon="telegram">
            {privacy.contactCta}
          </Button>
        </div>
      </Container>
    </article>
  );
}
