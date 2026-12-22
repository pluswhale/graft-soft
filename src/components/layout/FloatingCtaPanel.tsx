"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";

type FloatingCtaPanelProps = {
  primaryCta: string;
  secondaryCta: string;
  primaryHref: string;
  newTabLabel: string;
};

/**
 * Sticky bottom CTA panel (step 2). The hero buttons live here instead of the
 * hero flow: the panel is pinned to the bottom-centre of the viewport, floats
 * above the page in a dimmed state, brightens on hover and tucks itself away
 * once the contact section / footer (which carry their own CTAs) scrolls
 * into view.
 */
export function FloatingCtaPanel({ primaryCta, secondaryCta, primaryHref, newTabLabel }: FloatingCtaPanelProps) {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const targets = [
      document.getElementById("contact"),
      document.querySelector("footer"),
    ].filter((node): node is HTMLElement => node !== null);
    if (targets.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        setHidden(entries.some((entry) => entry.isIntersecting));
      },
      { threshold: 0.2 },
    );
    targets.forEach((target) => observer.observe(target));
    return () => observer.disconnect();
  }, []);

  return (
    <div
      aria-hidden={hidden}
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center pb-[calc(1rem+env(safe-area-inset-bottom))] lg:inset-x-[var(--rail-w)]"
    >
      <div className="cta-float-enter pointer-events-auto max-w-full">
        <nav data-hidden={hidden} inert={hidden} aria-label={primaryCta} className="cta-float flex flex-wrap items-center justify-center gap-3 px-5">
          <Button href={primaryHref} external newTabLabel={newTabLabel} className="cta-btn">
            {primaryCta}
          </Button>
          <Button href="#cases" variant="secondary" icon="arrow" className="cta-btn">
            {secondaryCta}
          </Button>
        </nav>
      </div>
    </div>
  );
}
