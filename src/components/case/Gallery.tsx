"use client";

import { X } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { CaseImage } from "@/content/cases/types";

export function Gallery({ images, openLabel, closeLabel }: { images: CaseImage[]; openLabel: string; closeLabel: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open !== null && !el.open) el.showModal();
    if (open === null && el.open) el.close();
  }, [open]);

  const current = open === null ? null : images[open];

  return (
    <div className="!mt-16">
      <ul className="-mx-5 flex snap-x snap-mandatory gap-6 overflow-x-auto px-5 pb-6 [scrollbar-width:thin] sm:-mx-8 sm:px-8 xl:-mx-14 xl:px-14">
        {images.map((img, i) => (
          <li key={img.src} className="w-[85%] shrink-0 snap-start sm:w-[62%] lg:w-[40%]">
            <figure>
              <button
                type="button"
                onClick={() => setOpen(i)}
                data-cursor="button"
                className="group relative block aspect-[16/10] w-full overflow-hidden rounded-2xl border border-border bg-white"
              >
                <Image
                  src={img.src}
                  alt={img.alt}
                  fill
                  quality={90}
                  /* карточка = 40% ленты (лента шире контейнера): 42vw покрывает 1024–1503px, дальше фикс 595px */
                  sizes="(min-width: 1504px) 595px, (min-width: 1024px) 42vw, (min-width: 640px) 62vw, 85vw"
                  className="object-cover object-left-top transition-transform duration-[1.2s] ease-[var(--ease-expo)] group-hover:scale-[1.03]"
                />
                <span className="sr-only">{openLabel}</span>
              </button>
              {img.caption ? (
                <figcaption className="mt-4 flex gap-3 text-[0.9375rem] leading-snug text-ink-secondary">
                  <span className="font-mono text-[0.75rem] text-primary">{String(i + 1).padStart(2, "0")}</span>
                  {img.caption}
                </figcaption>
              ) : null}
            </figure>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialog}
        onClose={() => setOpen(null)}
        onClick={(e) => e.target === e.currentTarget && setOpen(null)}
        className="m-auto max-h-[92vh] w-[min(92vw,1400px)] overflow-visible bg-transparent p-0 backdrop:bg-night/85 backdrop:backdrop-blur-sm"
      >
        {current ? (
          <figure className="relative">
            <Image src={current.src} alt={current.alt} width={2400} height={1500} quality={90} sizes="(min-width: 1522px) 1400px, 92vw" className="h-auto max-h-[82vh] w-full rounded-2xl object-contain" />
            {current.caption ? <figcaption className="mt-4 text-center text-[0.9375rem] text-white/80">{current.caption}</figcaption> : null}
            <button
              type="button"
              onClick={() => setOpen(null)}
              aria-label={closeLabel}
              className="absolute -top-3 -right-3 flex size-10 items-center justify-center rounded-full bg-white text-ink shadow-float"
            >
              <X aria-hidden className="size-4" />
            </button>
          </figure>
        ) : null}
      </dialog>
    </div>
  );
}
