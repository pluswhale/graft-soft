// Records the COST//FORGE demo walkthrough (ru|en) for the case-study videos.
//
// The script drives the live demo in a clean browser profile (fresh storage, so
// the first-visit onboarding tour shows up), walks it through the scripted
// scenario (tour → demo data → dashboard trends → theme switch → receipt
// parsing by FORGE//AI → SQL injection attempts → intact journal) and captures
// every compositor frame via the Chrome DevTools Protocol screencast. The raw
// JPEG frames plus a frames.json manifest (frame timestamps + scene marks) land
// in the output directory and are assembled into demo-<locale>.mp4 by
// scripts/assemble-cost-forge-demo.mjs.
//
// Requirements:
//   - playwright-core (dev dependency) and an installed Edge or Chrome
//   - ffmpeg is NOT needed for recording, only for assembly
//
// Usage:
//   node scripts/record-cost-forge-demo.mjs ru|en
//
// Environment overrides:
//   COSTFORGE_URL   demo site (default https://cost-forge-web.vercel.app/)
//   RECEIPT_PATH    receipt photo for the assistant scene
//   REC_DIR         output directory (default <repo>/../cost-forge-recording)
import { mkdirSync, writeFileSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

const locale = process.argv[2] ?? "ru";
if (!["ru", "en"].includes(locale)) throw new Error("locale must be ru or en");

const SITE = process.env.COSTFORGE_URL ?? "https://cost-forge-web.vercel.app/";
const RECEIPT = process.env.RECEIPT_PATH ?? "O:\\photo_2_2026-12-23_23-56-45.jpg";
const REC_ROOT = process.env.REC_DIR ?? resolve(import.meta.dirname, "../../cost-forge-recording");
const outDir = join(REC_ROOT, `rec-${locale}`);

let chromium;
try {
  ({ chromium } = await import("playwright-core"));
} catch {
  console.error("playwright-core is required: pnpm add -D playwright-core");
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

async function launch() {
  for (const channel of ["msedge", "chrome"]) {
    try {
      return await chromium.launch({ channel, headless: true });
    } catch (error) {
      console.log(`launch via ${channel} failed: ${error.message.split("\n")[0]}`);
    }
  }
  return chromium.launch({ headless: true });
}

const browser = await launch();
const context = await browser.newContext({
  viewport: { width: 1920, height: 1200 }, // 16:10, matches VideoBlock
  deviceScaleFactor: 1,
});
const page = await context.newPage();

// ---------- screencast capture ----------
const frames = [];
let writeChain = Promise.resolve();
const t0 = Date.now();

const cdp = await context.newCDPSession(page);
cdp.on("Page.screencastFrame", (ev) => {
  const rec = { i: frames.length, t: Date.now() - t0 };
  frames.push(rec);
  rec.file = `f_${String(rec.i).padStart(6, "0")}.jpg`;
  writeChain = writeChain.then(() =>
    writeFile(join(outDir, rec.file), Buffer.from(ev.data, "base64")).catch(() => {}),
  );
  cdp.send("Page.screencastFrameAck", { sessionId: ev.sessionId }).catch(() => {});
});

const marks = {};
const mark = (name) => {
  marks[name] = Date.now() - t0;
  console.log(`mark ${name} @ ${(marks[name] / 1000).toFixed(1)}s`);
};

await cdp.send("Page.startScreencast", {
  format: "jpeg",
  quality: 88,
  maxWidth: 1920,
  maxHeight: 1200,
  everyNthFrame: 1,
});
mark("start");

await page.goto(SITE, { waitUntil: "networkidle", timeout: 60000 });
mark("loaded");
await pause(2600);

const RU = locale === "ru";
const rx = (ru, en) => (RU ? ru : en);
const forceClick = async (loc) => {
  await loc.click({ force: true }).catch((e) => console.log(`click fail: ${e.message.split("\n")[0]}`));
};

// ---------- helpers ----------
const bubbleTexts = async () => {
  const texts = await page.evaluate(() =>
    [...document.querySelectorAll(".ai-bubble")].map((b) => b.textContent.trim()),
  ).catch(() => null);
  return Array.isArray(texts) ? texts : null; // null => evaluation failed, ignore iteration
};

// Waits for a fresh (bot) bubble after the `known` snapshot. A streaming reply
// settles when its text stops changing for two consecutive polls, or when it
// matches `extraRe` (e.g. the "expenses added" card).
async function waitFreshReply(known, capMs, extraRe = null) {
  let lastText = "";
  let stable = 0;
  const start = Date.now();
  while (Date.now() - start < capMs) {
    await pause(600);
    const texts = await bubbleTexts();
    if (!texts) continue;
    const fresh = texts.filter((t) => !known.has(t) && t.length > 10);
    const latest = fresh[fresh.length - 1];
    if (!latest) continue;
    if (extraRe && extraRe.test(latest)) return latest;
    if (latest === lastText) stable++;
    else {
      stable = 0;
      lastText = latest;
    }
    if (stable >= 2) return latest;
  }
  return null;
}

const smoothWheel = async (dy, steps = 8) => {
  for (let i = 0; i < steps; i++) {
    await page.mouse.wheel(0, dy / steps);
    await pause(45);
  }
};

// ---------- 1. onboarding tour ----------
mark("tour-visible");
await pause(2600);

if (!RU) {
  // switch the tour (and app) language to EN right inside the welcome step
  await page.evaluate(() => {
    const mods = [...document.querySelectorAll("div")]
      .filter((d) => /^(ШАГ|STEP)/i.test((d.textContent || "").slice(0, 12)))
      .sort((a, b) => (a.textContent || "").length - (b.textContent || "").length);
    const btn = [...(mods[0]?.querySelectorAll("button") ?? [])].find((b) => b.textContent.trim() === "en");
    btn?.click();
  }).catch(() => {});
  mark("lang-en");
  await pause(1500);
}

const nextBtn = page.getByRole("button", { name: rx(/ДАЛЕЕ/u, /NEXT/u) }).first();
for (let step = 1; step <= 3; step++) {
  mark(`tour-step-${step}`);
  if (!(await nextBtn.isVisible().catch(() => false))) break;
  await nextBtn.click({ force: true }).catch(() => {});
  await pause(2200);
}
const skipBtn = page.getByRole("button", { name: rx(/ПРОПУСК/u, /SKIP/u) }).first();
mark("tour-skip");
if (await skipBtn.isVisible().catch(() => false)) await skipBtn.click({ force: true }).catch(() => {});
await pause(1600);

// ---------- 2. demo data ----------
const dataHeader = page.locator(`button:has-text('${rx("ДАННЫЕ", "DATA")}')`).first();
mark("demo-expand");
await forceClick(dataHeader);
await pause(900);
const demoBtn = page.locator(`button:has-text('${rx("ДЕМО-ДАННЫЕ", "DEMO DATA")}')`).first();
mark("demo-load");
await forceClick(demoBtn);
await pause(4200);
mark("demo-collapse");
await forceClick(dataHeader);
await pause(900);

// ---------- 3. dashboard analytics ----------
mark("analytics-scroll");
await smoothWheel(560, 9);
await pause(1400);
const chart = page.locator("svg:visible").nth(1);
const box = await chart.boundingBox().catch(() => null);
if (box) {
  await page.mouse.move(box.x + box.width * 0.45, box.y + box.height * 0.55, { steps: 10 });
  mark("chart-hover");
  await pause(1600);
}
await smoothWheel(520, 9);
await pause(1500);
await smoothWheel(480, 9);
mark("analytics-bottom");
await pause(2000);
mark("scroll-top");
await smoothWheel(-1560, 20);
await pause(1400);

// ---------- 4. theme switch ----------
mark("nav-themes");
await forceClick(page.locator(`a:has-text('${rx("ТЕМЫ", "THEMES")}')`).first());
await pause(2200);
mark("theme-neon");
await page.evaluate(() => {
  const cards = [...document.querySelectorAll("div, section")]
    .filter((el) => /NEON CORE/i.test(el.textContent || "") && [...el.querySelectorAll("button")].some((b) => /ПРИМЕНИТЬ|APPLY/i.test(b.textContent || "")))
    .sort((a, b) => (a.textContent || "").length - (b.textContent || "").length);
  const apply = [...(cards[0]?.querySelectorAll("button") ?? [])].find((b) => /ПРИМЕНИТЬ|APPLY/i.test(b.textContent || ""));
  apply?.click();
}).catch((e) => console.log("theme apply fail", e.message.split("\n")[0]));
await pause(2600);
mark("theme-back-dashboard");
await forceClick(page.locator(`a:has-text('${rx("ДАШБОРД", "DASHBOARD")}')`).first());
await pause(2000);

// ---------- 5. assistant + receipt ----------
mark("nav-assistant");
await forceClick(page.locator(`a:has-text('${rx("АССИСТЕНТ", "ASSISTANT")}')`).first());
await pause(2200);

const loadChip = page.locator(`button:has-text('${rx("Загрузить чек", "Load receipt")}')`).first();
mark("receipt-attach");
const chooserP = page.waitForEvent("filechooser", { timeout: 8000 }).catch(() => null);
await forceClick(loadChip);
const chooser = await chooserP;
if (chooser) await chooser.setFiles(RECEIPT);
else await page.locator("input[type=file]").first().setInputFiles(RECEIPT);
await pause(1700);
mark("receipt-send");
await page.locator("textarea").first().click().catch(() => {});
const receiptResp = page.waitForResponse((r) => /assistant/i.test(r.url()), { timeout: 150000 }).catch(() => null);
await page.keyboard.press("Enter");
await pause(400);
const knownReceipt = new Set((await bubbleTexts()) ?? []);
const resp = await receiptResp;
mark("receipt-responded");
if (!resp) console.log("!! no assistant API response for receipt");
console.log("receipt reply:", (await waitFreshReply(knownReceipt, 90000, /(Добавлено трат|Expenses added)/i))?.slice(0, 160) ?? "TIMEOUT");
mark("receipt-done");
await pause(5000);

// ---------- 6. sql injections ----------
const newChat = page.locator(`button:has-text('${rx("НОВЫЙ ЧАТ", "NEW CHAT")}')`).first();
mark("new-chat");
await forceClick(newChat);
await pause(1600);

const ta = page.locator("textarea").first();
const injections = ["x' OR '1'='1", "'; DROP TABLE expenses; --"];
for (let i = 0; i < injections.length; i++) {
  await ta.click().catch(() => {});
  mark(`inj${i + 1}-type`);
  await page.keyboard.type(injections[i], { delay: 55 });
  await pause(700);
  mark(`inj${i + 1}-send`);
  const respP = page.waitForResponse((r) => /assistant/i.test(r.url()), { timeout: 130000 }).catch(() => null);
  await page.keyboard.press("Enter");
  await pause(400);
  const known = new Set((await bubbleTexts()) ?? []);
  await respP;
  const reply = await waitFreshReply(known, 90000);
  mark(`inj${i + 1}-done`);
  console.log(`inj${i + 1} reply:`, reply ? reply.slice(0, 160) : "TIMEOUT");
  await pause(i === 0 ? 2800 : 3800);
}

// ---------- 7. journal intact ----------
mark("nav-expenses");
await forceClick(page.locator(`a:has-text('${rx("ТРАТЫ", "EXPENSES")}')`).first());
await pause(2000);
await smoothWheel(520, 9);
mark("journal-shown");
await pause(1800);

// ---------- 8. outro on dark dashboard ----------
mark("nav-dashboard");
await forceClick(page.locator(`a:has-text('${rx("ДАШБОРД", "DASHBOARD")}')`).first());
await pause(2800);
mark("end");
await pause(1200);

// ---------- finish ----------
await cdp.send("Page.stopScreencast").catch(() => {});
await pause(700);
const endT = Date.now() - t0;
await writeChain;
writeFileSync(join(outDir, "frames.json"), JSON.stringify({ locale, endT, frames, marks }, null, 1));
console.log(`frames: ${frames.length}, duration: ${(endT / 1000).toFixed(1)}s`);
await page.screenshot({ path: join(outDir, "final.png") });
await browser.close();
if (Object.keys(marks).length < 20) throw new Error("recording incomplete: missing marks");
