import { Fragment, type ReactNode } from "react";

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

export function Markdown(props: Props) {
  const blocks = props.text.replace(/\r\n/g, "\n").split(/\n{2,}/);
  return (
    <div className="space-y-3 text-[15px] leading-relaxed text-foreground/90">
      {blocks.map((block, b) => {
        const lines = block.split("\n").filter((l) => l.trim());
        if (!lines.length) return null;
        const bullet = lines.every((l) => /^\s*[-*•]\s+/.test(l));
        const numbered = lines.every((l) => /^\s*\d+[.)]\s+/.test(l));
        if (bullet || numbered) {
          const Tag = numbered ? "ol" : "ul";
          return (
            <Tag key={b} className={numbered ? "list-decimal space-y-1 pl-5 marker:text-muted-foreground" : "list-disc space-y-1 pl-5 marker:text-muted-foreground"}>
              {lines.map((l, i) => (
                <li key={i}>{inline(l.replace(/^\s*([-*•]|\d+[.)])\s+/, ""), props, `${b}-${i}-`)}</li>
              ))}
            </Tag>
          );
        }
        const heading = /^#{1,6}\s+(.*)$/.exec(lines[0]);
        if (heading && lines.length === 1) {
          return <p key={b} className="font-semibold text-foreground">{inline(heading[1], props, `${b}-`)}</p>;
        }
        return (
          <p key={b}>
            {lines.map((l, i) => (
              <Fragment key={i}>
                {i > 0 && <br />}
                {inline(l.replace(/^#{1,6}\s+/, ""), props, `${b}-${i}-`)}
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}
