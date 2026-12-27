// Overlays localized caption cards onto an already-finished case demo video.
//
// Used for cases whose screen recording is final (no re-cut needed), e.g.
// ai-knowledge-assistant: the source MP4 keeps its own burned-in step cards,
// and the Graftsoft-style caption cards (rendered by
// scripts/render-case-captions.mjs into REC_DIR/captions/<case>/<locale>/)
// are added at the bottom of the frame with alpha fades.
//
// Usage:
//   node scripts/overlay-case-captions.mjs <caseId> <locale>
//
// Environment overrides:
//   REC_DIR     recordings root (default <repo>/../cost-forge-recording)
//   FFMPEG_BIN  path to ffmpeg/ffprobe directory or binary
import { execFileSync } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const [caseId, locale] = process.argv.slice(2);
if (!caseId || !locale) throw new Error("usage: node scripts/overlay-case-captions.mjs <caseId> <locale>");

const REC_ROOT = process.env.REC_DIR ?? resolve(import.meta.dirname, "../../cost-forge-recording");
const CASE_DIR = resolve(import.meta.dirname, "../public/videos/cases");
const binDir = process.env.FFMPEG_BIN ? process.env.FFMPEG_BIN.replace(/\\ffmpeg\.exe$/, "") : null;
const ffmpeg = binDir ? join(binDir, "ffmpeg.exe") : "ffmpeg";

// caption windows per case, in seconds of the source video; captions missing a
// PNG for the requested locale (e.g. intro/outro only for ru) are skipped
const CASES = {
  "ai-knowledge-assistant": {
    source: "demo.mp4",
    captions: [
      { id: "intro", in: 0.4, out: 3.5 },
      { id: "knowledge", in: 4.2, out: 9.4 },
      { id: "citations", in: 9.9, out: 18.8 },
      { id: "source", in: 19.6, out: 24.6 },
      { id: "sandbox", in: 25.4, out: 37.2 },
      { id: "tickets", in: 37.9, out: 49.0 },
      { id: "access", in: 49.6, out: 59.2 },
      { id: "honest", in: 59.8, out: 63.6 },
      { id: "agent", in: 64.4, out: 72.3 },
      { id: "evals", in: 73.0, out: 85.9 },
      { id: "outro", in: 86.5, out: 91.2 },
    ],
  },
};

const spec = CASES[caseId];
if (!spec) throw new Error(`unknown case "${caseId}", known: ${Object.keys(CASES).join(", ")}`);

const capsDir = join(REC_ROOT, "captions", caseId, locale);
const source = join(CASE_DIR, caseId, spec.source);
const outName = join(CASE_DIR, caseId, `demo-${locale}.mp4`);

// transparent padding baked into every caption PNG / card bottom above the
// frame edge, clear of the native <video> controls
const PAD = 84;
const BOTTOM_GAP = 88;
const FADE = 0.45;

const parts = [];
const overlayArgs = [];
let last = "0:v";
let used = 0;
spec.captions.forEach((cap) => {
  const png = join(capsDir, `${cap.id}.png`);
  if (!existsSync(png)) return; // locale without this caption (intro/outro are ru-only)
  const i = used++;
  overlayArgs.push("-loop", "1", "-framerate", "30", "-t", (cap.out + 0.9).toFixed(2), "-i", png);
  const idx = overlayArgs.filter((a) => a === "-i").length; // 1-based input index
  parts.push(
    `[${idx}:v]scale=iw/2:ih/2:flags=lanczos,format=rgba,` +
    `fade=t=in:st=${cap.in.toFixed(2)}:d=${FADE}:alpha=1,fade=t=out:st=${cap.out.toFixed(2)}:d=${FADE}:alpha=1[cap${i}]`,
  );
  parts.push(
    `[${last}][cap${i}]overlay=x=(main_w-overlay_w)/2:y=main_h-overlay_h-${BOTTOM_GAP - PAD}:` +
    `eof_action=pass:enable='between(t,${cap.in.toFixed(2)},${(cap.out + FADE + 0.2).toFixed(2)})':format=auto[o${i}]`,
  );
  last = `o${i}`;
});
if (!used) throw new Error(`no caption PNGs found in ${capsDir}`);
parts.push(`[${last}]format=yuv420p[vout]`);

console.log(`overlaying ${overlayArgs.filter((a) => a === "-i").length} captions onto ${spec.source} (${locale})...`);
execFileSync(ffmpeg, [
  "-y", "-hide_banner", "-loglevel", "error",
  "-i", source,
  ...overlayArgs,
  "-filter_complex", parts.join(";"),
  "-map", "[vout]",
  "-c:v", "libx264", "-preset", "slow", "-crf", "20", "-pix_fmt", "yuv420p",
  "-movflags", "+faststart", "-an",
  outName,
], { stdio: "inherit" });

const size = statSync(outName).size;
console.log(`DONE demo-${locale}.mp4: ${(size / 1048576).toFixed(1)} MB`);
