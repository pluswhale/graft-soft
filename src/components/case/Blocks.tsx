import Image from "next/image";
import type { ReactNode } from "react";
import type { CaseFrontmatter } from "@/content/cases/types";
import { reveal } from "@/lib/motion";

export function Callout({ children }: { tone?: string; children: ReactNode }) {
  return (
    <aside className="flex gap-3 rounded-2xl border border-violet/25 bg-violet/[0.05] px-5 py-4 text-[0.9375rem] leading-relaxed text-ink [&_p]:text-[0.9375rem] [&_p]:text-ink">
      <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-violet" />
      <div>{children}</div>
    </aside>
  );
}

export function Decision({ n, title, children }: { n: string; title: string; children: ReactNode }) {
  return (
    <article className="grid gap-3 border-t border-border pt-7 sm:grid-cols-[5.5rem_minmax(0,1fr)] sm:gap-6" {...reveal()}>
      <span className="font-mono text-[0.875rem] text-primary">[{n}]</span>
      <div>
        <h3 className="text-[clamp(1.25rem,1.05rem+0.6vw,1.625rem)] font-semibold leading-snug tracking-[-0.025em] text-ink">{title}</h3>
        <div className="mt-3 text-lead text-ink-secondary">{children}</div>
      </div>
    </article>
  );
}

export function Diagram({ src, alt }: { src: string; alt: string }) {
  return (
    <figure data-scene="pass" className="!mt-2 mb-6">
      <a href={src} target="_blank" rel="noopener noreferrer" className="block" data-cursor="button">
        <div className="scene-zoom relative aspect-[20/11] overflow-hidden rounded-2xl border border-border bg-surface shadow-float">
          <Image src={src} alt={alt} fill sizes="(min-width: 1024px) 60vw, 100vw" className="object-contain" />
        </div>
      </a>
    </figure>
  );
}

export function Metrics({ metrics, note, label }: { metrics: CaseFrontmatter["metrics"]; note?: string; label: string }) {
  if (!metrics.length) return null;
  return (
    <div className="!mt-14 rounded-3xl border border-border bg-surface p-6 shadow-soft sm:p-8" {...reveal()}>
      <p className="font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-ink-muted">{label}</p>
      <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-4">
        {metrics.map((m) => (
          <div key={m.label}>
            <dd className="font-mono text-[clamp(1.75rem,1.2rem+1.6vw,2.75rem)] font-medium leading-none tracking-[-0.04em] text-ink">{m.value}</dd>
            <dt className="mt-3 text-[0.875rem] leading-snug text-ink-secondary">{m.label}</dt>
          </div>
        ))}
      </dl>
      {note ? <p className="!mt-7 border-t border-border pt-5 text-[0.875rem] leading-relaxed text-ink-muted">{note}</p> : null}
    </div>
  );
}

export function TechStack({ technologies, label }: { technologies: string[]; label: string }) {
  return (
    <div className="!mt-0">
      <p className="sr-only">{label}</p>
      <ul className="flex flex-wrap gap-2">
        {technologies.map((t) => (
          <li
            key={t}
            className="rounded-full border border-border bg-surface px-4 py-2 font-mono text-[0.8125rem] text-ink"
          >
            {t}
          </li>
        ))}
      </ul>
    </div>
  );
}
