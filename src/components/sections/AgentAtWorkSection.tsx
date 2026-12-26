import type { Dictionary } from "@/content/types";
import { reveal } from "@/lib/motion";
import { Container } from "@/components/ui/Container";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { AgentStream } from "./AgentStream";

/**
 * «Агент за работой» — тёмная секция-сплит: слева текст и вертикальная
 * статистика, справа живой «терминал запуска агента».
 */
export function AgentAtWorkSection({ agentAtWork }: { agentAtWork: Dictionary["agentAtWork"] }) {
  return (
    <section id="agent" aria-labelledby="agent-at-work-title" className="agent-v4 relative overflow-hidden bg-night py-20 text-white lg:py-28">
      <div className="pointer-glow pointer-glow--night" aria-hidden />
      <Container>
        <div className="relative grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-5" {...reveal()}>
            <Eyebrow tone="dark">{agentAtWork.eyebrow}</Eyebrow>
            <h2 id="agent-at-work-title" className="mt-6 text-heading font-semibold text-white">
              {agentAtWork.title}
            </h2>
            <p className="mt-5 max-w-md text-lead text-white/70">{agentAtWork.lead}</p>

            <dl className="mt-10 grid">
              {agentAtWork.stats.map((stat) => (
                <div key={stat.label} className="agent-stat border-t border-white/10 py-4">
                  <dt className="text-[clamp(1.5rem,1.1rem+1.6vw,2.25rem)] font-bold leading-none tracking-[-0.03em] text-mint">
                    {stat.value}
                  </dt>
                  <dd className="mt-1.5 text-[0.875rem] text-white/60">{stat.label}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="lg:col-span-7" {...reveal(140)}>
            <AgentStream agentAtWork={agentAtWork} />
            <p className="mt-4 text-[0.75rem] text-white/40">{agentAtWork.disclaimer}</p>
          </div>
        </div>
      </Container>
    </section>
  );
}
