"use client";

import { Play } from "lucide-react";
import Image from "next/image";
import { useRef, useState } from "react";

type VideoBlockProps = {
  src: string;
  poster: string;
  duration?: string;
  label: string;
};

export function VideoBlock({ src, poster, duration, label }: VideoBlockProps) {
  const [playing, setPlaying] = useState(false);
  const ref = useRef<HTMLVideoElement>(null);

  const play = () => {
    setPlaying(true);
    requestAnimationFrame(() => void ref.current?.play());
  };

  return (
    <div data-scene="pass" className="!mt-0">
      <div className="scene-zoom relative aspect-[16/10] overflow-hidden rounded-2xl border border-white bg-black shadow-[0_40px_120px_-40px_rgb(74_56_120/0.45)]">
        {playing ? (
          <video
            ref={ref}
            src={src}
            poster={poster}
            controls
            playsInline
            preload="auto"
            className="absolute inset-0 h-full w-full"
          />
        ) : (
          <button
            type="button"
            onClick={play}
            aria-label={label}
            data-cursor="button"
            className="group absolute inset-0 block h-full w-full"
          >
            <Image src={poster} alt="" fill quality={90} sizes="(min-width: 1504px) 1376px, 96vw" className="object-cover transition-transform duration-[1.2s] ease-[var(--ease-expo)] group-hover:scale-[1.02]" />
            <span className="absolute inset-0 bg-night/10 transition-colors group-hover:bg-night/0" />
            <span className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-3 rounded-full bg-white/90 py-3 pl-3 pr-6 text-ink shadow-float backdrop-blur transition-transform duration-500 ease-[var(--ease-expo)] group-hover:scale-105">
              <span className="flex size-12 items-center justify-center rounded-full pearl-fill">
                <Play aria-hidden className="ml-0.5 size-5 fill-current" />
              </span>
              <span className="text-[0.9375rem] font-semibold">{label}</span>
              {duration ? <span className="font-mono text-[0.8125rem] text-ink-secondary">{duration}</span> : null}
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
