import Image from "next/image";
import { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { FeatureSync } from "./FeatureSync";

type FeatureProps = { title: string; image: string; alt: string; children: ReactNode };

export function Feature({ title, children }: FeatureProps) {
  return (
    <div data-feature className="border-t border-border py-8 first:border-t-0 first:pt-0 lg:flex lg:min-h-[58vh] lg:flex-col lg:justify-center lg:py-0">
      <h3 className="text-[clamp(1.375rem,1.1rem+0.9vw,2rem)] font-semibold leading-tight tracking-[-0.03em] text-ink">{title}</h3>
      <div className="mt-3 text-lead text-ink-secondary">{children}</div>
    </div>
  );
}

export function Features({ children }: { children: ReactNode }) {
  const items = Children.toArray(children).filter(
    (child): child is ReactElement<FeatureProps> => isValidElement<Partial<FeatureProps>>(child) && Boolean(child.props.image),
  );

  return (
    <div data-features className="not-prose relative grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12">
      <div>
        {items.map((item, i) => (
          <div key={item.props.title}>
            <div className="mb-6 overflow-hidden rounded-2xl border border-border shadow-soft lg:hidden">
              <Image src={item.props.image} alt={item.props.alt} width={2400} height={1500} quality={90} sizes="100vw" className="h-auto w-full" />
            </div>
            <div data-feature-index={i}>{item}</div>
          </div>
        ))}
      </div>
      <div className="hidden lg:block">
        <div className="sticky top-[calc(50svh-min(19vw,17rem))]">
          <div className="feature-media relative aspect-[16/10] overflow-hidden rounded-2xl border border-border bg-surface shadow-float">
            {items.map((item, i) => (
              <Image
                key={item.props.image + i}
                src={item.props.image}
                alt={item.props.alt}
                fill
                quality={90}
                sizes="(min-width: 1024px) 55vw, 100vw"
                data-active={i === 0 ? "true" : undefined}
                className="object-cover object-left-top"
              />
            ))}
          </div>
        </div>
      </div>
      <FeatureSync />
    </div>
  );
}
