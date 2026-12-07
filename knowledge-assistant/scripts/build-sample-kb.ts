import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chunkMarkdown, embeddingText, titleFromMarkdown } from "../src/lib/chunk";
import { EMBED_MODEL, embed } from "../src/lib/ml/models";
import type { SampleKb } from "../src/lib/sample-kb-format";

const DIR = "public/sample-kb";
const INTERNAL = new Set(["support-playbook.md", "known-issues.md"]);
const ORDER = [
  "pricing-and-plans.md",
  "refunds-and-cancellations.md",
  "getting-started.md",
  "api-reference.md",
  "troubleshooting.md",
  "security-and-data.md",
  "support-playbook.md",
  "known-issues.md",
];

async function main() {
  const files = readdirSync(DIR).filter((f) => f.endsWith(".md"));
  files.sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  const kb: SampleKb = { model: EMBED_MODEL, docs: [] };
  for (const fileName of files) {
    const markdown = readFileSync(join(DIR, fileName), "utf8");
    const id = fileName.replace(/\.md$/, "");
    const title = titleFromMarkdown(markdown, id);
    const chunks = chunkMarkdown(markdown, title);
    const vectors = await embed(chunks.map(embeddingText), "passage");
    kb.docs.push({
      id,
      title,
      fileName,
      size: Buffer.byteLength(markdown),
      visibility: INTERNAL.has(fileName) ? "internal" : "public",
      chunks: chunks.map((c, i) => ({
        ...c,
        embedding: Buffer.from(vectors[i].buffer, vectors[i].byteOffset, vectors[i].byteLength).toString("base64"),
      })),
    });
    console.log(`${fileName}: ${chunks.length} chunks`);
  }
  writeFileSync(join(DIR, "index.json"), JSON.stringify(kb));
  console.log(`Wrote ${kb.docs.reduce((s, d) => s + d.chunks.length, 0)} chunks to ${DIR}/index.json`);
}

main();
