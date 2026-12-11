export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={className}>
      <rect width="32" height="32" rx="9" className="fill-primary" />
      <path d="M9 17.5 13.5 22 23 10.5" fill="none" stroke="white" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" opacity=".35" />
      <circle cx="11" cy="11" r="2.6" fill="white" />
      <circle cx="21" cy="21" r="2.6" fill="white" />
      <path d="M11 11 21 21" stroke="white" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
