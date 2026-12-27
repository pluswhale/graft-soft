// Assembles the COST//FORGE demo recording into the localized case-study video.
//
// Input: a recording produced by scripts/record-cost-forge-demo.mjs (raw JPEG
// frames + frames.json with scene marks) plus caption cards rendered by
// scripts/render-cost-forge-captions.mjs. The assembler:
//   1. cuts only the kept scene ranges (long model waits are dropped),
//   2. builds a CFR 1920x1200/30fps H.264 intermediate,
//   3. joins scenes with crossfades (a longer one for the light→dark theme
//      flip) and overlays the localized caption cards with alpha fades,
//      lifted above the native <video> controls,
//   4. encodes the final MP4 (H.264, yuv420p, faststart) into
//      public/videos/cases/cost-forge/demo-<locale>.mp4.
//   With --poster it also refreshes public/images/cases/cost-forge/
//   video-poster.webp from a raw frame right after the theme switch.
//
// Requirements: ffmpeg with libx264/libwebp (FFMPEG_BIN or `ffmpeg` in PATH).
//
// Usage:
//   node scripts/assemble-cost-forge-demo.mjs ru|en [--poster]
//
// Environment overrides:
//   REC_DIR     recordings root (default <repo>/../cost-forge-recording)
//   FFMPEG_BIN  path to ffmpeg/ffprobe directory or binary
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, statSync, copyFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";

const locale = process.argv[2] ?? "ru";
if (!["ru", "en"].includes(locale)) throw new Error("locale must be ru or en");
const withPoster = process.argv.includes("--poster");

const REC_ROOT = process.env.REC_DIR ?? resolve(import.meta.dirname, "../../cost-forge-recording");
const PUBLIC = resolve(import.meta.dirname, "../public");
const recDir = join(REC_ROOT, `rec-${locale}`);
const outName = join(PUBLIC, "videos", "cases", "cost-forge", `demo-${locale}.mp4`);

const binDir = process.env.FFMPEG_BIN ? process.env.FFMPEG_BIN.replace(/\\ffmpeg\.exe$/, "") : null;
const ffmpeg = binDir ? join(binDir, "ffmpeg.exe") : "ffmpeg";
const ffprobe = binDir ? join(binDir, "ffprobe.exe") : "ffprobe";

const { endT, frames, marks } = JSON.parse(readFileSync(join(recDir, "frames.json"), "utf8"));
const end = endT / 1000;
const T = (name) => marks[name] / 1000;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Caption card texts live in scripts/render-cost-forge-captions.mjs, which
// renders them as transparent PNGs next to the recordings (REC_ROOT/captions).

// Scene segments; the theme scene is split around the flip so it can be crossfaded.
const raw = [
  { id: "tour", from: 0, to: T("tour-skip") + 1.6, caption: "tour" },
  { id: "demo", from: T("demo-expand") - 0.4, to: T("demo-collapse") + 0.9, caption: "demo" },
  { id: "analytics", from: T("analytics-scroll") - 0.3, to: T("scroll-top") + 1.4, caption: "analytics" },
  { id: "theme-a", from: T("nav-themes") - 0.3, to: T("theme-neon") - 0.05 },
  // theme-b ends right before the dashboard navigation, so the app's
  // "// connecting..." boot screen stays out of the cut; the dark dashboard
  // reappears in the outro as the closing shot
  { id: "theme-b", from: T("theme-neon") + 0.05, to: T("theme-back-dashboard") - 0.15, caption: "theme" },
  { id: "assist-a", from: T("nav-assistant") + 0.05, to: T("receipt-send") + 3.2 },
  { id: "assist-b", from: T("receipt-done") - 0.35, to: T("receipt-done") + 5.0, caption: "receipt" },
  { id: "inj1-a", from: T("new-chat") - 0.3, to: T("inj1-send") + 3.2 },
  { id: "inj1-b", from: T("inj1-done") - 0.35, to: T("inj1-done") + 2.8 },
  { id: "inj2-a", from: T("inj2-type") - 0.3, to: T("inj2-send") + 3.2 },
  { id: "inj2-b", from: T("inj2-done") - 0.35, to: T("inj2-done") + 3.8, caption: "sql" },
  { id: "journal", from: T("nav-expenses") - 0.3, to: T("journal-shown") + 1.8, caption: "journal" },
  { id: "outro", from: T("nav-dashboard") - 0.3, to: end - 0.15 },
];
const segs = [];
let prevTo = 0;
for (const s of raw) {
  const from = clamp(s.from, prevTo, end);
  const to = clamp(s.to, from + 0.6, end);
  if (to - from < 0.5) throw new Error(`segment ${s.id} too short`);
  segs.push({ ...s, from, to, dur: to - from });
  prevTo = to;
}

// extra tightening so the RU cut fits the "80 seconds" chapter headline
const TRIM = { ru: { tour: 0.5, "assist-b": 0.6, "inj2-b": 0.3, journal: 0.3 }, en: {} };
for (const seg of segs) {
  const cut = TRIM[locale]?.[seg.id] ?? 0;
  if (cut) {
    seg.to = Math.max(seg.to - cut, seg.from + 0.5);
    seg.dur = seg.to - seg.from;
  }
}

// ---------- pass 1: selective concat of the kept ranges ----------
const lines = ["ffconcat version 1.0"];
let fi = 0;
for (const seg of segs) {
  while (fi < frames.length && frames[fi].t / 1000 < seg.from) fi++;
  let i = fi;
  while (i < frames.length && frames[i].t / 1000 < seg.to) {
    const start = Math.max(frames[i].t / 1000, seg.from);
    const nextT = i + 1 < frames.length ? frames[i + 1].t / 1000 : end;
    const dur = Math.min(nextT, seg.to) - start;
    if (dur > 0.005) lines.push(`file '${frames[i].file}'`, `duration ${dur.toFixed(4)}`);
    i++;
  }
}
lines.push(`file '${frames[frames.length - 1].file}'`);
writeFileSync(join(recDir, "cut.ffconcat"), lines.join("\n") + "\n");

console.log("pass 1: building intermediate...");
execFileSync(ffmpeg, [
  "-y", "-hide_banner", "-loglevel", "error",
  "-f", "concat", "-safe", "0", "-i", join(recDir, "cut.ffconcat"),
  "-vf", "fps=30,format=yuv420p",
  "-c:v", "libx264", "-preset", "veryfast", "-crf", "10", "-an",
  join(recDir, "intermediate.mp4"),
], { stdio: "inherit" });

// ---------- pass 2: transitions + caption overlays ----------
const FT = 0.28; // default transition
const THEME_T = 0.55; // theme flip transition
const transitions = segs.map((s, i) => (segs[i - 1]?.id === "theme-a" && s.id === "theme-b" ? THEME_T : FT));

// caption cards rendered by scripts/render-case-captions.mjs
const capsDir = join(REC_ROOT, "captions", "cost-forge", locale);
const PAD = 84; // transparent padding baked into every caption PNG
const BOTTOM_GAP = 88; // card bottom above the frame edge, clear of <video> controls

// where each segment lands on the output timeline (xfade eats T from each join)
const outWin = [];
{
  let len = segs[0].dur;
  outWin.push({ start: 0, end: segs[0].dur });
  for (let k = 1; k < segs.length; k++) {
    const offset = len - transitions[k];
    outWin.push({ start: offset + transitions[k], end: offset + segs[k].dur });
    len = offset + segs[k].dur;
  }
}

const parts = [];
let acc = 0;
segs.forEach((seg, i) => {
  // the intermediate holds only the kept ranges back to back, so each segment's
  // trim window starts at the cumulative length of the previous segments
  parts.push(`[0:v]trim=start=${acc.toFixed(3)}:duration=${seg.dur.toFixed(3)},setpts=PTS-STARTPTS[c${i}]`);
  acc += seg.dur;
  parts.push(`[c${i}]format=yuv420p[g${i}]`);
});
let cur = "g0";
let acc2 = segs[0].dur;
segs.forEach((seg, i) => {
  if (i === 0) return;
  const tr = transitions[i];
  const offset = Math.max(acc2 - tr, 0);
  parts.push(`[${cur}][g${i}]xfade=transition=fade:duration=${tr.toFixed(2)}:offset=${offset.toFixed(3)}[x${i}]`);
  cur = `x${i}`;
  acc2 = acc2 + segs[i].dur - tr;
});

// overlay the caption cards with alpha fades
const overlayArgs = [];
segs.forEach((seg, i) => {
  if (!seg.caption) return;
  const png = join(capsDir, `${seg.caption}.png`);
  if (!existsSync(png)) throw new Error(`caption PNG missing: ${png} — run scripts/render-case-captions.mjs first`);
  const win = outWin[i];
  overlayArgs.push("-loop", "1", "-framerate", "30", "-t", (win.end + 0.6).toFixed(2), "-i", png);
  const idx = overlayArgs.filter((a) => a === "-i").length; // 1-based input index of this caption
  const span = win.end - win.start;
  const fade = Math.min(0.5, Math.max(0.28, (span - 1.2) / 2));
  const inAt = +(win.start + 0.6).toFixed(2);
  const outAt = +(win.end - 0.5 - fade).toFixed(2);
  parts.push(
    `[${idx}:v]scale=iw/2:ih/2:flags=lanczos,format=rgba,` +
    `fade=t=in:st=${inAt}:d=${fade.toFixed(2)}:alpha=1,fade=t=out:st=${outAt}:d=${fade.toFixed(2)}:alpha=1[cap${i}]`,
  );
  parts.push(
    `[${cur}][cap${i}]overlay=x=(main_w-overlay_w)/2:y=main_h-overlay_h-${BOTTOM_GAP - PAD}:` +
    `eof_action=pass:enable='between(t,${inAt.toFixed(2)},${(outAt + fade + 0.2).toFixed(2)})':format=auto[o${i}]`,
  );
  cur = `o${i}`;
});
parts.push(`[${cur}]scale=out_range=tv,format=yuv420p[vout]`);
const graph = parts.join(";");

console.log("pass 2: transitions + caption overlays...");
execFileSync(ffmpeg, [
  "-y", "-hide_banner", "-loglevel", "error",
  "-i", join(recDir, "intermediate.mp4"),
  ...overlayArgs,
  "-filter_complex", graph,
  "-map", "[vout]",
  "-c:v", "libx264", "-preset", "slow", "-crf", "20", "-pix_fmt", "yuv420p",
  "-movflags", "+faststart", "-an",
  outName,
], { stdio: "inherit" });

// ---------- optional poster ----------
if (withPoster) {
  const posterT = T("theme-back-dashboard") + 1.6;
  let best = frames[0];
  for (const f of frames) if (Math.abs(f.t / 1000 - posterT) < Math.abs(best.t / 1000 - posterT)) best = f;
  const rawPoster = join(recDir, "poster-frame.jpg");
  copyFileSync(join(recDir, best.file), rawPoster);
  if (!existsSync(rawPoster)) throw new Error("poster frame missing");
  execFileSync(ffmpeg, [
    "-y", "-hide_banner", "-loglevel", "error",
    "-i", rawPoster,
    "-c:v", "libwebp", "-q:v", "92",
    join(PUBLIC, "images", "cases", "cost-forge", "video-poster.webp"),
  ], { stdio: "inherit" });
  console.log("poster updated");
}

const dur = execFileSync(ffprobe, ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", outName]).toString().trim();
const size = statSync(outName).size;
console.log(`DONE demo-${locale}.mp4: ${(+dur).toFixed(1)}s, ${(size / 1048576).toFixed(1)} MB, planned ${acc.toFixed(1)}s`);
