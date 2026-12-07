"use client";

import { useEffect, useRef } from "react";

export function FeatureSync() {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = ref.current?.closest<HTMLElement>("[data-features]");
    if (!root) return;
    const features = Array.from(root.querySelectorAll<HTMLElement>("[data-feature-index]"));
    const media = Array.from(root.querySelectorAll<HTMLElement>(".feature-media > *"));
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const index = Number((entry.target as HTMLElement).dataset.featureIndex);
          media.forEach((el, i) => (i === index ? el.setAttribute("data-active", "true") : el.removeAttribute("data-active")));
        }
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    features.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return <span ref={ref} hidden />;
}
