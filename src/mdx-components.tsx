import type { MDXComponents } from "mdx/types";
import { cloneElement, isValidElement, createElement, type ReactNode } from "react";
import { fixDashes } from "@/lib/typography";

/**
 * Типографика в прозе кейсов (MDX): тире не переносится на новую строку —
 * перед ним ставится неразрывный пробел (см. lib/typography.ts).
 */
function fixTextNodes(node: ReactNode): ReactNode {
  if (typeof node === "string") return fixDashes(node);
  if (Array.isArray(node)) {
    return node.map((child, index) => (
      <span key={index}>{fixTextNodes(child)}</span>
    ));
  }
  if (isValidElement(node)) {
    const children = (node.props as { children?: ReactNode }).children;
    return cloneElement(node, undefined, fixTextNodes(children));
  }
  return node;
}

function withTypography(tag: "p" | "li" | "h1" | "h2" | "h3" | "h4" | "blockquote" | "figcaption" | "td" | "th" | "strong" | "em") {
  function TypographyTag({ children, ...rest }: { children?: ReactNode; className?: string; id?: string }) {
    return createElement(tag, rest, fixTextNodes(children));
  }
  return TypographyTag as unknown as MDXComponents["p"];
}

export function useMDXComponents(components: MDXComponents): MDXComponents {
  return {
    ...components,
    p: withTypography("p"),
    li: withTypography("li"),
    h1: withTypography("h1"),
    h2: withTypography("h2"),
    h3: withTypography("h3"),
    h4: withTypography("h4"),
    blockquote: withTypography("blockquote"),
    figcaption: withTypography("figcaption"),
    td: withTypography("td"),
    th: withTypography("th"),
    strong: withTypography("strong"),
    em: withTypography("em"),
  };
}
