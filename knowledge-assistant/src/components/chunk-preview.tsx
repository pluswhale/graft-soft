"use client";

import { FileText, Lock } from "lucide-react";
import { Fragment, useMemo } from "react";
import { useAppState } from "@/components/app-state";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const STOP = new Set("the a an and or of to in on for is are was be with how do does i my we you your can what which when where why it this that at by from if as about".split(" "));

function highlightTerms(highlight?: string) {
  if (!highlight) return [];
  return [...new Set(highlight.toLowerCase().match(/[a-z0-9$][a-z0-9$.,-]*[a-z0-9]|[a-z0-9]/g) ?? [])].filter(
    (t) => t.length > 2 && !STOP.has(t),
  );
}

function Highlighted({ text, terms }: { text: string; terms: string[] }) {
  if (!terms.length) return <>{text}</>;
  const escaped = terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const parts = text.split(new RegExp(`\\b((?:${escaped.join("|")})\\w*)`, "gi"));
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <mark key={i} className="rounded-sm bg-primary/12 text-foreground">
            {part}
          </mark>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}

export function ChunkPreviewDialog() {
  const { preview, setPreview } = useAppState();
  const terms = useMemo(() => highlightTerms(preview?.highlight), [preview?.highlight]);
  return (
    <Dialog open={!!preview} onOpenChange={(open) => !open && setPreview(null)}>
      <DialogContent className="sm:max-w-xl">
        {preview && (
          <>
            <DialogHeader>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <FileText className="size-3.5" />
                {preview.label ?? "Source chunk"}
                {preview.visibility === "internal" && (
                  <Badge variant="outline" className="border-warning/50 text-warning">
                    <Lock /> Internal
                  </Badge>
                )}
              </div>
              <DialogTitle>{preview.docTitle}</DialogTitle>
              <DialogDescription>{preview.headingPath.slice(1).join(" › ") || preview.headingPath[0]}</DialogDescription>
            </DialogHeader>
            <div className="scrollbar-thin max-h-[55vh] overflow-y-auto rounded-lg border bg-muted/30 p-4 text-sm leading-relaxed whitespace-pre-wrap">
              <Highlighted text={preview.text} terms={terms} />
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
