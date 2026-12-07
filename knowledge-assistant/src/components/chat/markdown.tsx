import { Fragment, type ReactNode } from "react";
import { cn } from "@/lib/utils";

interface Props {
  text: string;
  onCite?: (n: number) => void;
  citable?: (n: number) => boolean;
}

function inline(text: string, props: Props, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\[\d{1,2}\])/g;
  let last = 0;
  let i = 0;
  for (const match of text.matchAll(pattern)) {
    if (match.index > last) nodes.push(<Fragment key={`${keyPrefix}t${i++}`}>{text.slice(last, match.index)}</Fragment>);
    const token = match[0];
    const key = `${keyPrefix}m${i++}`;
    if (token.startsWith("**")) {
      nodes.push(<strong key={key} className="font-semibold text-foreground">{token.slice(2, -2)}</strong>);
    } else if (token.startsWith("`")) {
      nodes.push(<code key={key} className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em]">{token.slice(1, -1)}</code>);
    } else {
      const n = Number(token.slice(1, -1));
      nodes.push(
        props.citable?.(n) ? (
          <button
            key={key}
            type="button"
            onClick={() => props.onCite?.(n)}
            className="mx-0.5 inline-flex h-4.5 min-w-4.5 -translate-y-px items-center justify-center rounded-md bg-accent px-1 align-middle font-mono text-[10px] font-medium text-accent-foreground ring-1 ring-primary/15 transition-colors hover:bg-primary hover:text-primary-foreground"
            aria-label={`Open source ${n}`}
          >
            {n}
          </button>
        ) : (
          <Fragment key={key}>{token}</Fragment>
        ),
      );
    }
    last = match.index + token.length;
  }
  if (last < text.length) nodes.push(<Fragment key={`${keyPrefix}t${i}`}>{text.slice(last)}</Fragment>);
  return nodes;
}

type Segment = { kind: "p" | "ul" | "ol"; lines: string[] };

const BULLET = /^\s*[-*•]\s+/;
const NUMBERED = /^\s*\d+[.)]\s+/;

function segments(block: string): Segment[] {
  const out: Segment[] = [];
  for (const line of block.split("\n").filter((l) => l.trim())) {
    const kind = BULLET.test(line) ? "ul" : NUMBERED.test(line) ? "ol" : "p";
    const last = out.at(-1);
    if (last && last.kind === kind) last.lines.push(line);
    else out.push({ kind, lines: [line] });
  }
  return out;
}

export function Markdown(props: Props) {
  const blocks = props.text.replace(/\r\n/g, "\n").split(/\n{2,}/);
  return (
    <div className="space-y-3 text-[15px] leading-relaxed text-foreground/90">
      {blocks.flatMap((block, b) =>
        segments(block).map((seg, j) => {
          const key = `${b}-${j}`;
          if (seg.kind !== "p") {
            const Tag = seg.kind;
            return (
              <Tag
                key={key}
                className={cn(
                  "space-y-1 pl-5 marker:text-muted-foreground",
                  seg.kind === "ol" ? "list-decimal" : "list-disc",
                )}
              >
                {seg.lines.map((l, i) => (
                  <li key={i}>{inline(l.replace(BULLET, "").replace(NUMBERED, ""), props, `${key}-${i}-`)}</li>
                ))}
              </Tag>
            );
          }
          const heading = /^#{1,6}\s+(.*)$/.exec(seg.lines[0]);
          if (heading && seg.lines.length === 1) {
            return (
              <p key={key} className="font-semibold text-foreground">
                {inline(heading[1], props, `${key}-`)}
              </p>
            );
          }
          return (
            <p key={key}>
              {seg.lines.map((l, i) => (
                <Fragment key={i}>
                  {i > 0 && <br />}
                  {inline(l.replace(/^#{1,6}\s+/, ""), props, `${key}-${i}-`)}
                </Fragment>
              ))}
            </p>
          );
        }),
      )}
    </div>
  );
}
