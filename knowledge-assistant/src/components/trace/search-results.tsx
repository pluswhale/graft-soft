import { Lock } from "lucide-react";
import { fmtScore } from "@/lib/format";
import type { RetrievedChunk } from "@/lib/types";

export function SearchResults({ results, onOpen }: { results: RetrievedChunk[]; onOpen?: (r: RetrievedChunk) => void }) {
  return (
    <div className="overflow-hidden rounded-lg border bg-card">
      <div className="grid grid-cols-[1fr_repeat(4,2.75rem)] gap-1 border-b bg-muted/50 px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-wide text-muted-foreground">
        <span>Chunk</span>
        <span className="text-right">Vec</span>
        <span className="text-right">BM25</span>
        <span className="text-right">RRF</span>
        <span className="text-right">Rerank</span>
      </div>
      {results.map((r, i) => (
        <button
          type="button"
          key={r.chunkId}
          onClick={() => onOpen?.(r)}
          className="grid w-full grid-cols-[1fr_repeat(4,2.75rem)] items-center gap-1 border-b px-2.5 py-2 text-left last:border-b-0 hover:bg-muted/40"
        >
          <span className="min-w-0">
            <span className="flex items-center gap-1 truncate text-xs font-medium">
              <span className="font-mono text-[10px] text-muted-foreground">{i + 1}</span>
              <span className="truncate">{r.docTitle}</span>
              {r.visibility === "internal" && <Lock className="size-3 shrink-0 text-warning" aria-label="Internal" />}
            </span>
            <span className="block truncate text-[11px] text-muted-foreground">
              {r.headingPath.slice(1).join(" › ") || r.headingPath[0]}
            </span>
          </span>
          <span className="text-right font-mono text-[11px] tabular-nums">{fmtScore(r.scores.vector, 2)}</span>
          <span className="text-right font-mono text-[11px] tabular-nums">{fmtScore(r.scores.bm25, 1)}</span>
          <span className="text-right font-mono text-[11px] tabular-nums">{fmtScore(r.scores.fused * 100, 2)}</span>
          <span className="text-right font-mono text-[11px] font-medium tabular-nums text-primary">
            {fmtScore(r.scores.rerank, 1)}
          </span>
        </button>
      ))}
    </div>
  );
}
