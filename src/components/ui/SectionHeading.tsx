import { reveal } from "@/lib/motion";
import { cn } from "@/lib/cn";
import { Eyebrow } from "./Eyebrow";
import { OverlayLabel } from "./OverlayLabel";

type SectionHeadingProps = {
  id: string;
  eyebrow: string;
  title: string;
  lead?: string;
  /** Render the eyebrow as a large angled gradient label overlapping the title. */
  overlay?: boolean;
  className?: string;
};

export function SectionHeading({ id, eyebrow, title, lead, overlay, className }: SectionHeadingProps) {
  return (
    <div className={cn("grid gap-8 lg:grid-cols-12 lg:items-end lg:gap-10", className)}>
      <div className="lg:col-span-8 xl:col-span-7" {...reveal()}>
        {overlay ? (
          <OverlayLabel id={id.replace(/-title$/, "")}>{eyebrow}</OverlayLabel>
        ) : (
          <Eyebrow>{eyebrow}</Eyebrow>
        )}
        <h2 id={id} className={cn("text-heading font-semibold", overlay ? "mt-2" : "mt-6")}>
          {title}
        </h2>
      </div>
      {lead ? (
        <p
          className="max-w-xl text-lead text-ink-secondary lg:col-span-4 lg:col-start-9"
          {...reveal(120)}
        >
          {lead}
        </p>
      ) : null}
    </div>
  );
}
