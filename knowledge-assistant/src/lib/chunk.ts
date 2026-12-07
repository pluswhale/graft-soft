export interface Chunk {
  headingPath: string[];
  text: string;
  position: number;
}

const MAX_TOKENS = 380;
const MIN_TOKENS = 30;
const OVERLAP = 0.15;

export const estimateTokens = (text: string) => Math.ceil(text.split(/\s+/).filter(Boolean).length * 1.33);

interface Section {
  headingPath: string[];
  paragraphs: string[];
}

function splitSections(markdown: string): Section[] {
  const sections: Section[] = [];
  const path: string[] = [];
  let current: Section = { headingPath: [], paragraphs: [] };
  let buffer: string[] = [];

  const flushParagraph = () => {
    const p = buffer.join("\n").trim();
    if (p) current.paragraphs.push(p);
    buffer = [];
  };

  for (const line of markdown.split(/\r?\n/)) {
    const heading = /^(#{1,4})\s+(.+?)\s*#*$/.exec(line);
    if (heading) {
      flushParagraph();
      if (current.paragraphs.length) sections.push(current);
      const level = heading[1].length;
      path.length = level - 1;
      path[level - 1] = heading[2].trim();
      current = { headingPath: path.filter(Boolean), paragraphs: [] };
    } else if (line.trim() === "") {
      flushParagraph();
    } else {
      buffer.push(line);
    }
  }
  flushParagraph();
  if (current.paragraphs.length) sections.push(current);
  return sections;
}

function splitLong(paragraphs: string[]): string[] {
  const units = paragraphs.flatMap((p) =>
    estimateTokens(p) > MAX_TOKENS ? (p.match(/[^.!?]+[.!?]+(\s|$)|[^.!?]+$/g) ?? [p]).map((s) => s.trim()) : [p],
  );
  const parts: string[] = [];
  let current: string[] = [];
  let tokens = 0;
  for (const unit of units) {
    const t = estimateTokens(unit);
    if (tokens + t > MAX_TOKENS && current.length) {
      parts.push(current.join("\n\n"));
      const overlap: string[] = [];
      let overlapTokens = 0;
      for (let i = current.length - 1; i >= 0 && overlapTokens < MAX_TOKENS * OVERLAP; i--) {
        overlap.unshift(current[i]);
        overlapTokens += estimateTokens(current[i]);
      }
      current = overlapTokens + t > MAX_TOKENS ? [] : overlap;
      tokens = current.reduce((s, u) => s + estimateTokens(u), 0);
    }
    current.push(unit);
    tokens += t;
  }
  if (current.length) parts.push(current.join("\n\n"));
  return parts;
}

export function chunkMarkdown(markdown: string, fallbackTitle: string): Chunk[] {
  const sections = splitSections(markdown);
  const chunks: Chunk[] = [];
  let carry: Section | null = null;

  for (const section of sections) {
    const merged: Section = carry
      ? {
          headingPath: carry.headingPath.length ? carry.headingPath : section.headingPath,
          paragraphs: [
            ...carry.paragraphs,
            ...(carry.headingPath.length ? [`${section.headingPath.at(-1)}:`] : []),
            ...section.paragraphs,
          ],
        }
      : section;
    carry = null;
    if (estimateTokens(merged.paragraphs.join(" ")) < MIN_TOKENS && section !== sections.at(-1)) {
      carry = merged;
      continue;
    }
    for (const text of splitLong(merged.paragraphs)) {
      chunks.push({
        headingPath: merged.headingPath.length ? merged.headingPath : [fallbackTitle],
        text,
        position: chunks.length,
      });
    }
  }
  return chunks;
}

export const embeddingText = (chunk: Pick<Chunk, "headingPath" | "text">) =>
  `${chunk.headingPath.join(" > ")}\n\n${chunk.text}`;

export function titleFromMarkdown(markdown: string, fallback: string): string {
  return /^#\s+(.+)$/m.exec(markdown)?.[1].trim() ?? fallback;
}
