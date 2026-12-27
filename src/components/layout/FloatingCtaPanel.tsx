import { Button } from "@/components/ui/Button";

type FloatingCtaPanelProps = {
  label: string;
  primaryCta: string;
  secondaryCta: string;
};

export function FloatingCtaPanel({ label, primaryCta, secondaryCta }: FloatingCtaPanelProps) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
      <nav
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
