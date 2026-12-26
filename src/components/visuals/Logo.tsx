import { useId } from "react";
import { cn } from "@/lib/cn";

export function LogoMark({ className }: { className?: string }) {
  const id = useId();
  const maskId = `${id}-mask`;
  const fillId = `${id}-fill`;

  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden className={cn("size-8", className)}>
      <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64">
        <path
          fill="#fff"
          d="M12.17 33.2C17.03 40.27 17.03 41.01 17 47.93A14.5 14.5 0 1 0 45.07 42.88C42.62 36.41 42.37 35.71 44.46 27.38A18 18 0 1 0 12.17 33.2ZM44.4 27.61C46.35 20.25 47.93 19.36 51.5 18.94A8.5 8.5 0 1 0 44.06 4.95C41.72 7.67 40.1 8.49 32.91 6A18 18 0 1 0 44.4 27.61Z"
        />
        <circle cx="27" cy="23" r="7.6" fill="#000" />
        <circle cx="31.5" cy="48" r="5.6" fill="#000" />
      </mask>
      <linearGradient id={fillId} x1="22" y1="62" x2="54" y2="6" gradientUnits="userSpaceOnUse">
        <stop stopColor="#2F55F5" />
        <stop offset="0.42" stopColor="#7B66F5" />
        <stop offset="0.74" stopColor="#D884CC" />
        <stop offset="1" stopColor="#39BFE6" />
      </linearGradient>
      <rect width="64" height="64" fill={`url(#${fillId})`} mask={`url(#${maskId})`} />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-ink", className)}>
      <LogoMark className="size-8" />
      <span className="text-[1.125rem] font-bold tracking-[-0.035em]">Graftsoft</span>
    </span>
  );
}
