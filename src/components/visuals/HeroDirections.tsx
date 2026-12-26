import { ArrowUpRight } from "lucide-react";
import type { Dictionary } from "@/content/types";
import { ParallaxLayer } from "@/components/motion/ParallaxLayer";

type HeroDirectionsProps = {
  label: string;
  directions: Dictionary["hero"]["directions"];
};

export function HeroDirections({ label, directions }: HeroDirectionsProps) {
  return (
    <div className="grid items-center gap-8 md:grid-cols-[minmax(0,19rem)_1fr] md:gap-0">
      <div aria-hidden className="relative hidden aspect-square md:block">
        <ParallaxLayer speed={0.05} depth={-10} className="absolute bottom-0 left-0 w-[82%]">
          <div className="pearl aspect-square" />
        </ParallaxLayer>
        <ParallaxLayer speed={-0.04} depth={16} className="absolute left-[46%] top-[-8%] w-[28%]">
          <div className="pearl aspect-square" style={{ "--delay": "-4s" }} />
        </ParallaxLayer>
        <ParallaxLayer speed={-0.08} depth={26} className="absolute left-[14%] top-[2%] w-[12%]">
          <div className="pearl aspect-square" style={{ "--delay": "-7s" }} />
        </ParallaxLayer>
      </div>
      <nav aria-label={label} className="relative z-10 md:-ml-16">
        <ul className="grid gap-3 sm:grid-cols-2 sm:gap-4">
          {directions.map((direction, index) => (
            <li key={direction.title} className={index % 2 ? "sm:translate-y-6" : undefined}>
              <a
                href={`#${direction.section}`}
                data-cursor="button"
                className="hero-tile group flex h-full min-h-24 flex-col justify-between gap-5 rounded-[28px] p-5 sm:min-h-36 sm:p-6"
              >
                <span className="flex items-start justify-between gap-3">
                  <span className="text-[1.375rem] font-semibold leading-tight tracking-[-0.035em]">{direction.title}</span>
                  <ArrowUpRight
                    aria-hidden
                    className="mt-1 size-5 shrink-0 text-ink-secondary transition-transform duration-500 ease-[var(--ease-expo)] group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                    strokeWidth={1.75}
                  />
                </span>
                <span className="text-[0.9375rem] leading-snug text-ink-secondary">{direction.note}</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
