import type { Dictionary } from "@/content/types";
import { reveal } from "@/lib/motion";
import { site } from "@/lib/site";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { TeamDiagram } from "@/components/visuals/TeamDiagram";

type TeamSectionProps = {
  team: Dictionary["team"];
  newTabLabel: string;
};

export function TeamSection({ team, newTabLabel }: TeamSectionProps) {
  return (
    <section id="team" aria-labelledby="team-title" className="section-space relative isolate overflow-hidden">
      <div aria-hidden className="team-aurora" />
      <Container>
        <SectionHeading id="team-title" eyebrow={team.eyebrow} title={team.title} lead={team.lead} overlay />

        <div className="mt-14 lg:mt-20" {...reveal(80)}>
          <TeamDiagram team={team} />
        </div>

        <div className="mt-14 grid gap-8 border-t border-border-strong pt-7 lg:mt-20 lg:grid-cols-12 lg:items-start lg:gap-10" {...reveal()}>
          <h3 className="text-[1.375rem] font-semibold tracking-[-0.03em] lg:col-span-3">{team.constants.title}</h3>
          <ul className="grid gap-6 sm:grid-cols-3 lg:col-span-6">
            {team.constants.items.map((item) => (
              <li key={item} className="text-[0.9375rem] leading-relaxed text-ink-secondary">
                {item}
              </li>
            ))}
          </ul>
          <div className="lg:col-span-3 lg:justify-self-end">
            <Button href={site.telegram} external newTabLabel={newTabLabel} icon="telegram">
              {team.cta}
            </Button>
          </div>
        </div>
      </Container>
    </section>
  );
}
