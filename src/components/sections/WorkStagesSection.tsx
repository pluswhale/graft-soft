import type { Dictionary } from "@/content/types";
import { reveal } from "@/lib/motion";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { StageAccordion } from "@/components/visuals/StageAccordion";

export function WorkStagesSection({ stages }: { stages: Dictionary["stages"] }) {
  return (
    <section id="stages" aria-labelledby="stages-title" className="section-space relative">
      <Container>
        <SectionHeading id="stages-title" eyebrow={stages.eyebrow} title={stages.title} lead={stages.lead} overlay />
        <div className="mt-12 lg:mt-16" {...reveal(80)}>
          <StageAccordion stages={stages.items} workLabel={stages.workLabel} outputLabel={stages.outputLabel} />
        </div>
      </Container>
    </section>
  );
}
