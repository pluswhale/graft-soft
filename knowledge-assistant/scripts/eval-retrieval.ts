import { readFileSync } from "node:fs";
import golden from "../src/content/golden-set.json";
import { buildHybridIndex, hybridSearch } from "../src/lib/hybrid-search";
import { embed, rerank } from "../src/lib/ml/models";
import type { SampleKb } from "../src/lib/sample-kb-format";
import type { ChunkRecord, GoldenItem } from "../src/lib/types";

async function main() {
  const kb: SampleKb = JSON.parse(readFileSync("public/sample-kb/index.json", "utf8"));
  const chunks: ChunkRecord[] = kb.docs.flatMap((d) =>
    d.chunks.map((c) => {
      const buf = Buffer.from(c.embedding, "base64");
      return {
        id: `sample-${d.id}-${c.position}`,
        docId: `sample-${d.id}`,
        docTitle: d.title,
        visibility: d.visibility,
        headingPath: c.headingPath,
        text: c.text,
        position: c.position,
        embedding: new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4),
      };
    }),
  );
  const index = buildHybridIndex(chunks);
  let hits = 0;
  let total = 0;
  for (const item of golden as GoldenItem[]) {
    const out = await hybridSearch(index, item.question, item.role, async (q) => (await embed([q], "query"))[0], rerank);
    const docs = out.results.map((r) => r.docId);
    const leak = out.results.some((r) => r.visibility === "internal") && item.role === "customer";
    let mark = "n/a";
    if (item.expectedSource) {
      total++;
      const hit = docs.includes(item.expectedSource);
      if (hit) hits++;
      mark = hit ? `hit@${docs.indexOf(item.expectedSource) + 1}` : "MISS";
    }
    console.log(`${item.id} ${mark.padEnd(6)} leak=${leak} top=${docs[0]} rr=${out.results[0]?.scores.rerank?.toFixed(2)} ${Math.round(out.timings.totalMs)}ms`);
  }
  console.log(`hit@5 = ${hits}/${total}`);
}

main();
