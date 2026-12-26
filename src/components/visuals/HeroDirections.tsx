import { ArrowUpRight } from "lucide-react";
import type { Dictionary } from "@/content/types";
import { ParallaxLayer } from "@/components/motion/ParallaxLayer";

type HeroDirectionsProps = {
  label: string;
  directions: Dictionary["hero"]["directions"];
};

export function HeroDirections({ label, directions }: HeroDirectionsProps) {
  return (
    <div className="grid items-center gap-8 md:grid-cols-[minmax(0,17rem)_1fr] md:gap-12">
      <div aria-hidden className="relative hidden aspect-square md:block">
        <ParallaxLayer speed={0.05} depth={-10} className="absolute bottom-0 left-0 w-[78%]">
          <div className="pearl aspect-square" />
        </ParallaxLayer>
        <ParallaxLayer speed={-0.04} depth={16} className="absolute right-[6%] top-[4%] w-[32%]">
          <div className="pearl aspect-square" style={{ "--delay": "-4s" }} />
        </ParallaxLayer>
        <ParallaxLayer speed={-0.08} depth={26} className="absolute right-0 top-[44%] w-[12%]">
          <div className="pearl aspect-square" style={{ "--delay": "-7s" }} />
        </ParallaxLayer>
      </div>
      <nav aria-label={label}>
        <ul className="border-t border-border-strong">
          {directions.map((direction) => (
            <li key={direction.title} className="border-b border-border-strong">
              <a
                href={`#${direction.section}`}
                data-cursor="button"
                className="group flex min-h-[4.5rem] items-center gap-4 py-3"
              >
                <span className="flex flex-1 flex-col gap-x-6 sm:flex-row sm:items-baseline sm:justify-between">
                  <span className="text-[1.375rem] font-semibold tracking-[-0.035em] transition-transform duration-500 ease-[var(--ease-expo)] group-hover:translate-x-1.5">
                    {direction.title}
                  </span>
                  <span className="text-[0.9375rem] text-ink-secondary">{direction.note}</span>
                </span>
                <ArrowUpRight
                  aria-hidden
                  className="size-5 shrink-0 text-violet transition-transform duration-500 ease-[var(--ease-expo)] group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  strokeWidth={1.75}
                />
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
