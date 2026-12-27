import type { Dictionary } from "@/content/types";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { brandLogos } from "@/components/visuals/brandLogos";

type IntegrationsSectionProps = {
  integrations: Dictionary["integrations"];
};

type MarqueeRowProps = {
  items: string[];
  reverse?: boolean;
};

/**
 * Бегущая строка логотипов: непрерывная прокрутка, затухание по краям,
 * пауза при наведении. Контент дублируется для бесшовного цикла.
 */
function MarqueeRow({ items, reverse }: MarqueeRowProps) {
  return (
    <div className="integrations-mask">
      <div className={reverse ? "marquee-track marquee-track--reverse" : "marquee-track"}>
        {[...items, ...items].map((name, index) => {
          const logo = brandLogos[name];
          return (
            <span key={`${name}-${index}`} className="logo-chip">
              {logo ? (
                <svg
                  viewBox="0 0 24 24"
                  className="logo-chip-icon"
                  fill="currentColor"
                  style={{ color: logo.color }}
                  aria-hidden
                >
                  <path d={logo.path} />
                </svg>
              ) : null}
              <span className="logo-chip-name">{name}</span>
            </span>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Интеграции — две бегущие строки с логотипами: стек и фреймворки
 * в одном направлении, бренды сервисов — в противоположном.
 */
export function IntegrationsSection({ integrations }: IntegrationsSectionProps) {
  return (
    <section id="integrations" aria-labelledby="integrations-title" className="section-space overflow-hidden bg-surface">
      <Container>
        <SectionHeading id="integrations-title" eyebrow={integrations.eyebrow} title={integrations.title} lead={integrations.lead} />
      </Container>

      <div className="marquee mt-14 grid gap-4 lg:mt-20" aria-hidden>
        <MarqueeRow items={integrations.stacks} />
        <MarqueeRow items={integrations.brands} reverse />
      </div>
    </section>
  );
}
