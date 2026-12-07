import { site } from "@/lib/site";
import { reveal } from "@/lib/motion";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";

type CaseCtaProps = {
  title: string;
  text: string;
  primary: string;
  secondary: string;
  demoUrl?: string;
  newTabLabel: string;
};

export function CaseCta({ title, text, primary, secondary, demoUrl, newTabLabel }: CaseCtaProps) {
  return (
    <section aria-labelledby="case-cta-title" className="relative overflow-hidden bg-night text-white">
      <div aria-hidden className="pointer-events-none absolute -top-1/2 left-1/2 h-[60rem] w-[60rem] -translate-x-1/2 rounded-full bg-primary/25 blur-[140px]" />
      <div data-scene="pass" className="relative">
        <Container className="section-space">
          <h2
            id="case-cta-title"
            className="scene-rise max-w-[16ch] text-[clamp(2.5rem,1rem+5vw,6.5rem)] font-semibold leading-[0.98] tracking-[-0.05em] [--rise:60px]"
          >
            {title}
          </h2>
          <p className="mt-8 max-w-[40rem] text-statement text-white/70" {...reveal(100)}>
            {text}
          </p>
          <div className="mt-10 flex flex-wrap gap-3" {...reveal(160)}>
            <Button href={site.telegram} external newTabLabel={newTabLabel} variant="inverse" icon="telegram">
              {primary}
            </Button>
            {demoUrl ? (
              <Button href={demoUrl} external newTabLabel={newTabLabel} variant="outline-dark">
                {secondary}
              </Button>
            ) : null}
          </div>
        </Container>
      </div>
    </section>
  );
}
