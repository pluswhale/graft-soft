import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { site } from "@/lib/site";
import { fixDashes } from "@/lib/typography";

type AnswerTextProps = {
  text: string;
  streaming: boolean;
  newTabLabel: string;
  onInternalLink: () => void;
};

const TOKEN = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)|(https:\/\/t\.me\/pluswhale)/g;
const UNFINISHED = /(\*\*[^*]*|\[[^\]]*(\]\([^)]*|\])?)$/;
const BULLET = /^\s*(?:[-*•]|\d+[.)])\s+/;
const INTERNAL = /^\/(ru|en)(#[a-z]+|\/cases\/[a-z-]+|\/privacy)?$/;

function isKnownExternal(href: string) {
  if (href === site.telegram) return true;
  return URL.canParse(href) && new URL(href).protocol === "https:" && new URL(href).hostname.endsWith(".graftsoft.com");
}

const linkClass =
  "font-semibold text-primary underline decoration-primary/35 underline-offset-4 transition-colors hover:decoration-primary";

export function AnswerText({ text, streaming, newTabLabel, onInternalLink }: AnswerTextProps) {
  const renderLink = (label: string, href: string, key: string) => {
    if (INTERNAL.test(href)) {
      return (
        <Link key={key} href={href} onClick={onInternalLink} className={linkClass}>
          {label}
        </Link>
      );
    }
    if (isKnownExternal(href)) {
      return (
        <a key={key} href={href} target="_blank" rel="noopener noreferrer" className={linkClass}>
          {label}
          <span className="sr-only"> ({newTabLabel})</span>
        </a>
      );
    }
    return <Fragment key={key}>{label}</Fragment>;
  };

  const inline = (line: string): ReactNode[] => {
    const nodes: ReactNode[] = [];
    let last = 0;
    for (const match of line.matchAll(TOKEN)) {
      nodes.push(line.slice(last, match.index));
      const key = String(match.index);
      const [token, bold, label, href, bare] = match;
      if (bold) nodes.push(<strong key={key} className="font-semibold">{inline(bold)}</strong>);
      else if (bare) nodes.push(renderLink(site.telegramHandle, bare, key));
      else nodes.push(renderLink(label, href, key));
      last = match.index + token.length;
    }
    nodes.push(line.slice(last));
    return nodes;
  };

  const source = fixDashes(streaming ? text.replace(UNFINISHED, "") : text);
  const blocks: { list: boolean; lines: string[] }[] = [];
  for (const line of source.split("\n").filter((item) => item.trim())) {
    const list = BULLET.test(line);
    const previous = blocks.at(-1);
    if (list && previous?.list) previous.lines.push(line);
    else blocks.push({ list, lines: [line] });
  }

  return (
    <div className="grid gap-2.5 text-[0.9375rem] leading-relaxed text-ink [overflow-wrap:anywhere]">
      {blocks.map((block, index) =>
        block.list ? (
          <ul key={index} className="grid gap-1.5">
            {block.lines.map((line, item) => (
              <li key={item} className="grid grid-cols-[1.125rem_1fr]">
                <span aria-hidden className="mt-[0.7em] h-px w-2.5 bg-violet" />
                <span>{inline(line.replace(BULLET, ""))}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p key={index}>{inline(block.lines[0].replace(/^#+\s+/, ""))}</p>
        ),
      )}
    </div>
  );
}
