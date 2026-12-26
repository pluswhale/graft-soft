"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { AlertCircle, ClipboardPaste, FileText, Globe, Library, Loader2, Lock, Trash2, Upload } from "lucide-react";
import { useRef, useState, type DragEvent } from "react";
import { useAppState, useDocuments } from "@/components/app-state";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { db } from "@/lib/db";
import { fmtBytes } from "@/lib/format";
import {
  IngestError,
  MAX_USER_DOCS,
  deleteDocument,
  ingestFile,
  ingestPastedText,
  setDocumentVisibility,
  validateFile,
} from "@/lib/ingest";
import { ACCEPTED_EXTENSIONS } from "@/lib/parse";
import { cn } from "@/lib/utils";
import type { DocRecord, Visibility } from "@/lib/types";

const MAX_PASTE_CHARS = 50_000;

function VisibilityToggle({ value, onChange, disabled }: { value: Visibility; onChange: (v: Visibility) => void; disabled?: boolean }) {
  return (
    <div role="group" aria-label="Visibility" className="inline-flex h-7 rounded-md border bg-muted/50 p-0.5">
      {(["public", "internal"] as const).map((v) => (
        <button
          key={v}
          type="button"
          disabled={disabled}
          aria-pressed={value === v}
          onClick={() => onChange(v)}
          className={cn(
            "inline-flex items-center gap-1 rounded px-2 text-[11px] font-medium text-muted-foreground capitalize disabled:opacity-50",
            value === v && "bg-card text-foreground shadow-xs ring-1 ring-border",
            value === v && v === "internal" && "text-warning",
          )}
        >
          {v === "public" ? <Globe className="size-3" /> : <Lock className="size-3" />}
          {v}
        </button>
      ))}
    </div>
  );
}

function ModelLoadingCard() {
  const { models, modelsReady, modelError } = useAppState();
  if (modelsReady) return null;
  return (
    <div className="rounded-xl border bg-card p-4 shadow-xs">
      <div className="flex items-center gap-2 text-sm font-medium">
        {modelError ? <AlertCircle className="size-4 text-destructive" /> : <Loader2 className="size-4 animate-spin text-primary" />}
        {modelError ? "Local models could not load" : "Loading local models into your browser"}
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        {modelError ?? "One-time download, cached by the browser. Search and reranking then run fully offline."}
      </p>
      {!modelError && (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {[
            ["Embeddings · bge-small-en-v1.5", models.embedder],
            ["Reranker · ms-marco-MiniLM-L-6-v2", models.reranker],
          ].map(([label, value]) => (
            <div key={label as string}>
              <div className="mb-1.5 flex justify-between text-[11px] text-muted-foreground">
                <span>{label}</span>
                <span className="font-mono tabular-nums">{Math.round((value as number) * 100)}%</span>
              </div>
              <Progress value={(value as number) * 100} className="h-1.5" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function StatusCell({ doc }: { doc: DocRecord }) {
  if (doc.status === "ready")
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
        <span className="size-1.5 rounded-full bg-success" /> Indexed
      </span>
    );
  if (doc.status === "error")
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-destructive" title={doc.error}>
        <AlertCircle className="size-3.5" /> {doc.error ?? "Failed"}
      </span>
    );
  return (
    <div className="w-32">
      <div className="mb-1 text-[11px] text-muted-foreground">
        {doc.status === "parsing" ? "Parsing…" : `Embedding ${Math.round(doc.progress * 100)}%`}
      </div>
      <Progress value={doc.status === "parsing" ? 8 : doc.progress * 100} className="h-1" />
    </div>
  );
}

function ChunksDialog({ doc, onClose }: { doc: DocRecord | null; onClose: () => void }) {
  const { setPreview } = useAppState();
  const chunks = useLiveQuery(() => (doc ? db.chunks.where("docId").equals(doc.id).sortBy("position") : []), [doc?.id]);
  return (
    <Dialog open={!!doc} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{doc?.title}</DialogTitle>
          <DialogDescription>
            {doc?.chunkCount} chunks · split by headings, ~380 tokens max, 15% overlap on long sections
          </DialogDescription>
        </DialogHeader>
        <div className="scrollbar-thin max-h-[60vh] space-y-2 overflow-y-auto pr-1">
          {chunks?.map((c) => (
            <button
              type="button"
              key={c.id}
              onClick={() => setPreview({ docTitle: c.docTitle, headingPath: c.headingPath, text: c.text, visibility: c.visibility })}
              className="block w-full rounded-lg border bg-card p-3 text-left transition-colors hover:border-primary/30"
            >
              <div className="flex items-center gap-2 font-mono text-[10px] text-muted-foreground">
                <span>#{c.position + 1}</span>
                <span className="truncate">{c.headingPath.join(" › ")}</span>
              </div>
              <p className="mt-1 line-clamp-2 text-xs text-foreground/80">{c.text}</p>
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function PasteDialog({ open, onOpenChange, visibility }: { open: boolean; onOpenChange: (o: boolean) => void; visibility: Visibility }) {
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const submit = async () => {
    setError(null);
    try {
      onOpenChange(false);
      await ingestPastedText(title, text, visibility);
      setTitle("");
      setText("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not add text.");
      onOpenChange(true);
    }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Paste text</DialogTitle>
          <DialogDescription>Markdown headings are kept and used for chunking.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="paste-title">Title</Label>
            <Input id="paste-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Shipping policy" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="paste-text">Text</Label>
            <Textarea
              id="paste-text"
              value={text}
              maxLength={MAX_PASTE_CHARS}
              onChange={(e) => setText(e.target.value)}
              className="h-48 resize-none"
              placeholder="Paste a policy, FAQ or guide…"
            />
          </div>
          {error && <p className="text-xs text-destructive">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button disabled={text.trim().length < 20} onClick={submit}>
            Add to knowledge base
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function KnowledgeBase() {
  const { kbLoading, loadSample, modelsReady } = useAppState();
  const docs = useDocuments();
  const chunkCount = useLiveQuery(() => db.chunks.count(), [], 0);
  const inputRef = useRef<HTMLInputElement>(null);
  const [newVisibility, setNewVisibility] = useState<Visibility>("public");
  const [errors, setErrors] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [viewing, setViewing] = useState<DocRecord | null>(null);

  const userDocs = docs?.filter((d) => !d.sample).length ?? 0;
  const internal = docs?.filter((d) => d.visibility === "internal").length ?? 0;

  const addFiles = async (files: FileList | File[]) => {
    const list = Array.from(files);
    const problems: string[] = [];
    const accepted = list.filter((f) => {
      try {
        validateFile(f);
        return true;
      } catch (e) {
        problems.push(e instanceof Error ? e.message : String(e));
        return false;
      }
    });
    const room = MAX_USER_DOCS - userDocs;
    if (accepted.length > room) problems.push(`Only ${Math.max(room, 0)} more document(s) can be added in this demo.`);
    setErrors(problems);
    for (const file of accepted.slice(0, Math.max(room, 0))) {
      try {
        await ingestFile(file, newVisibility);
      } catch (e) {
        setErrors((prev) => [...prev, e instanceof IngestError ? e.message : `${file.name}: could not be processed.`]);
      }
    }
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files.length) void addFiles(e.dataTransfer.files);
  };

  return (
    <div className="scrollbar-thin h-full overflow-y-auto">
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 md:px-8 md:py-8">
        <PageHeader
          title="Knowledge Base"
          description="Documents are parsed, chunked and embedded in your browser, then stored in IndexedDB. Internal documents are hidden from customers before search runs."
          actions={
            <>
              <Button variant="outline" onClick={() => setPasteOpen(true)}>
                <ClipboardPaste /> Paste text
              </Button>
              <Button onClick={() => inputRef.current?.click()}>
                <Upload /> Upload files
              </Button>
              <input
                ref={inputRef}
                type="file"
                multiple
                hidden
                accept={ACCEPTED_EXTENSIONS.join(",")}
                onChange={(e) => {
                  if (e.target.files) void addFiles(e.target.files);
                  e.target.value = "";
                }}
              />
            </>
          }
        />

        <ModelLoadingCard />

        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            ["Documents", docs?.length ?? 0],
            ["Chunks", chunkCount],
            ["Internal", internal],
            ["Your uploads", `${userDocs} / ${MAX_USER_DOCS}`],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl border bg-card px-4 py-3 shadow-xs">
              <div className="text-xs text-muted-foreground">{label}</div>
              <div className="mt-1 font-mono text-xl font-medium tabular-nums">{value}</div>
            </div>
          ))}
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cn(
            "flex flex-col items-center justify-between gap-3 rounded-xl border border-dashed bg-card/60 px-5 py-4 transition-colors sm:flex-row",
            dragging && "border-primary bg-accent",
          )}
        >
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-lg bg-accent text-accent-foreground">
              <Upload className="size-4" />
            </div>
            <div>
              <div className="text-sm font-medium">Drop PDF, DOCX, MD or TXT files here</div>
              <div className="text-xs text-muted-foreground">Up to 5 MB each · up to {MAX_USER_DOCS} uploads</div>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            New documents are
            <VisibilityToggle value={newVisibility} onChange={setNewVisibility} />
          </div>
        </div>

        {errors.length > 0 && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            {errors.map((e) => (
              <p key={e}>{e}</p>
            ))}
          </div>
        )}

        <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
          {docs === undefined || (kbLoading && docs.length === 0) ? (
            <div className="space-y-3 p-4">
              {Array.from({ length: 5 }, (_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : docs.length === 0 ? (
            <div className="bg-hero-glow flex flex-col items-center px-6 py-16 text-center">
              <div className="flex size-12 items-center justify-center rounded-xl border bg-card shadow-xs">
                <Library className="size-5 text-primary" />
              </div>
              <h2 className="mt-4 font-medium">The knowledge base is empty</h2>
              <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                Load the sample help center of Orbitask, a fictional project planning SaaS, or upload your own documents.
              </p>
              <Button className="mt-5" onClick={loadSample} disabled={kbLoading}>
                {kbLoading && <Loader2 className="animate-spin" />} Load sample knowledge base
              </Button>
            </div>
          ) : (
            <ul className="divide-y">
              {docs.map((doc) => (
                <li key={doc.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center">
                  <button
                    type="button"
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    onClick={() => doc.status === "ready" && setViewing(doc)}
                  >
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border bg-muted/40">
                      <FileText className="size-4 text-muted-foreground" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-medium">{doc.title}</span>
                        {doc.sample && (
                          <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">
                            Sample
                          </Badge>
                        )}
                      </div>
                      <div className="truncate text-xs text-muted-foreground">
                        {doc.fileName} · {doc.type.toUpperCase()} · {fmtBytes(doc.size)}
                        {doc.status === "ready" && ` · ${doc.chunkCount} ${doc.chunkCount === 1 ? "chunk" : "chunks"}`}
                      </div>
                    </div>
                  </button>
                  <div className="flex items-center justify-between gap-4 pl-12 sm:justify-end sm:pl-0">
                    <StatusCell doc={doc} />
                    <VisibilityToggle
                      value={doc.visibility}
                      disabled={doc.status !== "ready"}
                      onChange={(v) => void setDocumentVisibility(doc.id, v)}
                    />
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Delete ${doc.title}`}
                      onClick={() => void deleteDocument(doc.id)}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        {!modelsReady && docs?.some((d) => d.status === "embedding") && (
          <p className="text-xs text-muted-foreground">Embedding starts as soon as the local model finishes loading.</p>
        )}
      </div>
      <PasteDialog open={pasteOpen} onOpenChange={setPasteOpen} visibility={newVisibility} />
      <ChunksDialog doc={viewing} onClose={() => setViewing(null)} />
    </div>
  );
}
