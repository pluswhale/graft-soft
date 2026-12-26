import { Plus } from "lucide-react";
import type { Dictionary, PricingStep } from "@/content/types";
import { cn } from "@/lib/cn";
import { reveal } from "@/lib/motion";
import { site } from "@/lib/site";
import { PointerGlow } from "@/components/motion/PointerGlow";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";

type PricingSectionProps = {
  pricing: Dictionary["pricing"];
  newTabLabel: string;
};

const stepLayout = [
  "surface-matte lg:col-span-4 lg:min-h-[32rem] xl:col-span-3 xl:min-h-[29rem]",
  "surface-pearl lg:col-span-4 lg:min-h-[35rem] xl:min-h-[33rem]",
  "surface-night text-white lg:col-span-4 lg:min-h-[38rem] xl:col-span-5 xl:min-h-[37rem]",
];

function StepCard({ step, index }: { step: PricingStep; index: number }) {
  const dark = index === 2;

  return (
    <li
      data-pointer-field={dark ? "" : undefined}
      suppressHydrationWarning
      data-cursor-theme={dark ? "dark" : undefined}
      className={cn("relative isolate flex flex-col overflow-hidden rounded-[32px] p-7 sm:p-9", stepLayout[index])}
      {...reveal(index * 110)}
    >
      {dark ? <PointerGlow variant="night" /> : null}
      <div className="flex items-start justify-between gap-4">
        <span
          aria-hidden
          className={cn(
            "font-semibold leading-none tracking-[-0.06em]",
            ["text-[3.5rem]", "text-[4.5rem]", "text-[5.5rem]"][index],
            dark ? "text-white/25" : "text-primary/25",
          )}
        >
          {index + 1}
        </span>
        {step.optional ? (
          <span className="rounded-full border border-white/25 px-3 py-1 text-[0.8125rem] font-medium text-white/80">{step.optional}</span>
        ) : null}
      </div>
      <h3 className="mt-6 text-[clamp(1.625rem,1.3rem+1vw,2.25rem)] font-semibold leading-[1.08] tracking-[-0.035em]">{step.title}</h3>
      <p className={cn("mt-3 text-[1rem] leading-relaxed", dark ? "text-white/70" : "text-ink-secondary")}>{step.text}</p>
      <ul className="mt-6 grid gap-2.5">
        {step.items.map((item) => (
          <li key={item} className={cn("flex gap-3 text-[0.9375rem] leading-snug", dark ? "text-white/90" : "text-ink")}>
            <Plus aria-hidden className={cn("mt-0.5 size-4 shrink-0", dark ? "text-mint" : "text-primary")} strokeWidth={2} />
            {item}
          </li>
        ))}
      </ul>
      <p
        className={cn(
          "mt-auto pt-8 text-[1.0625rem] font-semibold leading-snug tracking-[-0.015em]",
          dark ? "text-mint" : "text-primary",
        )}
      >
        {step.payment}
      </p>
    </li>
  );
}

export function PricingSection({ pricing, newTabLabel }: PricingSectionProps) {
  return (
    <section id="pricing" aria-labelledby="pricing-title" className="section-space relative bg-surface-muted">
      <Container>
        <SectionHeading id="pricing-title" eyebrow={pricing.eyebrow} title={pricing.title} lead={pricing.lead} overlay />

        <p className="mt-14 flex flex-wrap items-center gap-x-4 gap-y-2 text-[1.0625rem] text-ink lg:mt-16" {...reveal()}>
          <span className="font-semibold">{pricing.call.title}</span>
          <span aria-hidden className="h-px w-16 bg-ink sm:w-28" />
          <span className="text-ink-secondary">{pricing.call.text}</span>
        </p>

        <ol className="mt-8 grid gap-4 lg:grid-cols-12 lg:items-end lg:gap-5">
          {pricing.steps.map((step, index) => (
            <StepCard key={step.title} step={step} index={index} />
          ))}
        </ol>

        <div className="mt-10 grid gap-8 lg:mt-12 lg:grid-cols-12 lg:gap-10" {...reveal()}>
          <details className="group border-t border-ink lg:col-span-7">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 text-[1.0625rem] font-semibold text-ink [&::-webkit-details-marker]:hidden">
              {pricing.excluded.title}
              <Plus
                aria-hidden
                className="size-5 shrink-0 text-primary transition-transform duration-500 ease-[var(--ease-expo)] group-open:rotate-45 motion-reduce:transition-none"
              />
            </summary>
            <ul className="grid gap-x-8 gap-y-3 pb-4 pt-2 text-[0.9375rem] leading-relaxed text-ink-secondary sm:grid-cols-2">
              {pricing.excluded.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </details>
          <div className="flex flex-col items-start gap-6 lg:col-span-5">
            <p className="text-[1rem] leading-relaxed text-ink">{pricing.promise}</p>
            <Button href={site.telegram} external newTabLabel={newTabLabel} icon="telegram">
              {pricing.cta}
            </Button>
          </div>
        </div>
      </Container>
    </section>
  );
}
