"use client";

import type { DocType } from "./types";

export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const ACCEPTED_EXTENSIONS = [".pdf", ".docx", ".md", ".markdown", ".txt"];

export function docTypeFromName(name: string): DocType | null {
  const ext = name.toLowerCase().split(".").pop();
  if (ext === "pdf") return "pdf";
  if (ext === "docx") return "docx";
  if (ext === "md" || ext === "markdown") return "md";
  if (ext === "txt") return "txt";
  return null;
}

async function parsePdf(buffer: ArrayBuffer): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(buffer) }).promise;
  const pages: string[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    let text = "";
    for (const item of content.items) {
      if (!("str" in item)) continue;
      text += item.str + (item.hasEOL ? "\n" : " ");
    }
    pages.push(text.replace(/[ \t]+/g, " ").trim());
  }
  return pages.join("\n\n");
}

async function parseDocx(buffer: ArrayBuffer): Promise<string> {
  const mammoth = await import("mammoth");
  const { value: html } = await mammoth.convertToHtml({ arrayBuffer: buffer });
  const doc = new DOMParser().parseFromString(html, "text/html");
  const blocks: string[] = [];
  doc.body.querySelectorAll("h1,h2,h3,h4,p,li").forEach((el) => {
    const text = el.textContent?.trim();
    if (!text) return;
    const level = /^H(\d)$/.exec(el.tagName)?.[1];
    blocks.push(level ? `${"#".repeat(Number(level))} ${text}` : el.tagName === "LI" ? `- ${text}` : text);
  });
  return blocks.join("\n\n");
}

export async function parseFile(file: File, type: DocType): Promise<string> {
  if (type === "pdf") return parsePdf(await file.arrayBuffer());
  if (type === "docx") return parseDocx(await file.arrayBuffer());
  return file.text();
}
