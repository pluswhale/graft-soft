"use client";

import { chunkMarkdown, embeddingText, titleFromMarkdown } from "./chunk";
import { db } from "./db";
import { embedTexts } from "./ml/client";
import { invalidateIndex } from "./retrieval";
import { MAX_FILE_BYTES, docTypeFromName, parseFile } from "./parse";
import type { SampleKb } from "./sample-kb-format";
import type { DocRecord, DocType, Visibility } from "./types";

export const MAX_USER_DOCS = 10;
const EMBED_BATCH = 8;

const newId = () => crypto.randomUUID();

function decodeVector(base64: string): Float32Array {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return new Float32Array(bytes.buffer);
}

export async function loadSampleKb() {
  const kb: SampleKb = await fetch("/sample-kb/index.json").then((r) => r.json());
  const now = Date.now();
  await db.transaction("rw", db.documents, db.chunks, async () => {
    for (const [i, doc] of kb.docs.entries()) {
      await db.documents.put({
        id: `sample-${doc.id}`,
        title: doc.title,
        fileName: doc.fileName,
        type: "md",
        visibility: doc.visibility,
        status: "ready",
        progress: 1,
        chunkCount: doc.chunks.length,
        size: doc.size,
        sample: true,
        createdAt: now + i,
      });
      await db.chunks.bulkPut(
        doc.chunks.map((c) => ({
          id: `sample-${doc.id}-${c.position}`,
          docId: `sample-${doc.id}`,
          docTitle: doc.title,
          visibility: doc.visibility,
          headingPath: c.headingPath,
          text: c.text,
          position: c.position,
          embedding: decodeVector(c.embedding),
        })),
      );
    }
  });
  invalidateIndex();
}

export async function userDocCount() {
  return db.documents.filter((d) => !d.sample).count();
}

export class IngestError extends Error {}

export function validateFile(file: File): DocType {
  const type = docTypeFromName(file.name);
  if (!type) throw new IngestError(`${file.name}: unsupported file type. Use PDF, DOCX, MD or TXT.`);
  if (file.size > MAX_FILE_BYTES) throw new IngestError(`${file.name}: file is larger than 5 MB.`);
  return type;
}

async function indexText(doc: DocRecord, markdown: string) {
  const title = doc.type === "md" || doc.type === "paste" || doc.type === "docx" ? titleFromMarkdown(markdown, doc.title) : doc.title;
  const chunks = chunkMarkdown(markdown, title);
  if (chunks.length === 0) throw new IngestError("No text found in this document.");
  await db.documents.update(doc.id, { title, status: "embedding", progress: 0, chunkCount: chunks.length });

  const vectors: Float32Array[] = [];
  for (let i = 0; i < chunks.length; i += EMBED_BATCH) {
    const batch = chunks.slice(i, i + EMBED_BATCH);
    vectors.push(...(await embedTexts(batch.map(embeddingText), "passage")));
    await db.documents.update(doc.id, { progress: vectors.length / chunks.length });
  }

  await db.transaction("rw", db.documents, db.chunks, async () => {
    await db.chunks.bulkPut(
      chunks.map((c, i) => ({
        id: `${doc.id}-${c.position}`,
        docId: doc.id,
        docTitle: title,
        visibility: doc.visibility,
        headingPath: c.headingPath,
        text: c.text,
        position: c.position,
        embedding: vectors[i],
      })),
    );
    await db.documents.update(doc.id, { status: "ready", progress: 1 });
  });
  invalidateIndex();
}

async function ingest(source: { name: string; type: DocType; size: number; read: () => Promise<string> }, visibility: Visibility) {
  if ((await userDocCount()) >= MAX_USER_DOCS) throw new IngestError(`You can add up to ${MAX_USER_DOCS} documents in this demo.`);
  const doc: DocRecord = {
    id: newId(),
    title: source.name.replace(/\.[^.]+$/, ""),
    fileName: source.name,
    type: source.type,
    visibility,
    status: "parsing",
    progress: 0,
    chunkCount: 0,
    size: source.size,
    sample: false,
    createdAt: Date.now(),
  };
  await db.documents.add(doc);
  try {
    const text = await source.read();
    await indexText(doc, text);
  } catch (error) {
    await db.documents.update(doc.id, {
      status: "error",
      error: error instanceof Error ? error.message : "Could not process this document.",
    });
  }
}

export async function ingestFile(file: File, visibility: Visibility) {
  const type = validateFile(file);
  await ingest({ name: file.name, type, size: file.size, read: () => parseFile(file, type) }, visibility);
}

export async function ingestPastedText(title: string, text: string, visibility: Visibility) {
  const name = title.trim() || "Pasted text";
  const body = /^#\s/m.test(text) ? text : `# ${name}\n\n${text}`;
  await ingest({ name, type: "paste", size: new Blob([text]).size, read: async () => body }, visibility);
}

export async function deleteDocument(id: string) {
  await db.transaction("rw", db.documents, db.chunks, async () => {
    await db.chunks.where("docId").equals(id).delete();
    await db.documents.delete(id);
  });
  invalidateIndex();
}

export async function setDocumentVisibility(id: string, visibility: Visibility) {
  await db.transaction("rw", db.documents, db.chunks, async () => {
    await db.documents.update(id, { visibility });
    await db.chunks.where("docId").equals(id).modify({ visibility });
  });
  invalidateIndex();
}
