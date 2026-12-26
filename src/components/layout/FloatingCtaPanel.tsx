"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";

type FloatingCtaPanelProps = {
  label: string;
  primaryCta: string;
  secondaryCta: string;
};

export function FloatingCtaPanel({ label, primaryCta, secondaryCta }: FloatingCtaPanelProps) {
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    const targets = [
      document.getElementById("top"),
      document.getElementById("contact"),
      document.querySelector("footer"),
    ].filter((node): node is HTMLElement => node !== null);
    const visible = new Set<Element>();

    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      }
      setHidden(visible.size > 0);
    });
    targets.forEach((target) => observer.observe(target));
    return () => observer.disconnect();
  }, []);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
      <nav
        data-hidden={hidden}
        inert={hidden}
        aria-label={label}
        className="cta-float surface-glass pointer-events-auto relative flex items-center gap-1.5 rounded-full p-1.5"
      >
        <Button href="#contact" className="cta-btn">
          {primaryCta}
        </Button>
        <Button href="#cases" variant="ghost" className="cta-btn max-[359px]:hidden">
          {secondaryCta}
        </Button>
      </nav>
    </div>
  );
}
