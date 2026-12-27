import type { Dictionary } from "@/content/types";
import { reveal } from "@/lib/motion";
import { Container } from "@/components/ui/Container";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { AgentStream } from "./AgentStream";

export function AgentAtWorkSection({ agentAtWork }: { agentAtWork: Dictionary["agentAtWork"] }) {
  return (
    <section id="agent" aria-labelledby="agent-at-work-title" className="section-space relative isolate overflow-hidden">
      <div aria-hidden className="team-aurora" />
      <Container>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-5" {...reveal()}>
            <Eyebrow>{agentAtWork.eyebrow}</Eyebrow>
            <h2 id="agent-at-work-title" className="mt-6 text-heading font-semibold">
              {agentAtWork.title}
            </h2>
            <p className="mt-5 max-w-md text-lead text-ink-secondary">{agentAtWork.lead}</p>
          </div>

          <div className="lg:col-span-7" {...reveal(140)}>
            <AgentStream agentAtWork={agentAtWork} />
            <p className="mt-4 text-[0.8125rem] text-ink-secondary">{agentAtWork.disclaimer}</p>
          </div>
        </div>

        <dl className="mt-14 grid gap-x-10 sm:grid-cols-3 lg:mt-20">
          {agentAtWork.stats.map((stat, index) => (
            <div key={stat.label} className="border-t border-border-strong py-5" {...reveal(index * 80)}>
              <dt className="w-fit text-[clamp(2rem,1.4rem+1.8vw,3rem)] font-semibold leading-none tracking-[-0.045em]">
                <span className="text-iridescent pr-1">{stat.value}</span>
              </dt>
              <dd className="mt-2.5 text-[0.9375rem] text-ink-secondary">{stat.label}</dd>
            </div>
          ))}
        </dl>
      </Container>
    </section>
  );
}
