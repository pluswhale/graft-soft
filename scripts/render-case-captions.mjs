// Renders the case-study demo-video caption cards as transparent PNGs.
//
// The captions are real HTML/CSS in the Graftsoft design language — Manrope +
// IBM Plex Mono, the white glass card with the iridescent 1px edge from
// surface-glass, the pearl-fill badge circle from VideoBlock's play pill and
// the mono chapter-label typography (`[D] Демо`). Playwright screenshots each
// card with a transparent background at 2x; ffmpeg overlays them onto the
// videos (see scripts/assemble-cost-forge-demo.mjs and
// scripts/overlay-case-captions.mjs).
//
// For cost-forge the badge number matches the scene; for videos that already
// carry burned-in step cards (ai-knowledge-assistant) the badge repeats that
// card's number, so the two caption systems read as one chapter timeline.
//
// Requirements: playwright-core and an installed Edge or Chrome; internet
// access for Google Fonts (Manrope, IBM Plex Mono).
//
// Usage:
//   node scripts/render-case-captions.mjs [caseId]   (default: cost-forge)
//
// Environment overrides:
//   REC_DIR  recordings root (default <repo>/../cost-forge-recording)
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const caseId = process.argv[2] ?? "cost-forge";
const REC_ROOT = process.env.REC_DIR ?? resolve(import.meta.dirname, "../../cost-forge-recording");

let chromium;
try {
  ({ chromium } = await import("playwright-core"));
} catch {
  console.error("playwright-core is required: pnpm add -D playwright-core");
  process.exit(1);
}

// [D] marks the demo-chapter bookends (intro / outro slides) when a video has
// its own designed title and outro cards.
const CASES = {
  "cost-forge": {
    ru: [
      { id: "tour", tag: "ОНБОРДИНГ", text: "Первый визит: встроенный тур проводит по интерфейсу" },
      { id: "demo", tag: "ДАННЫЕ", text: "Демо-данные за 60 дней — в один клик" },
      { id: "analytics", tag: "ДИНАМИКА", text: "Динамика: траты по дням, доли категорий, прогноз месяца" },
      { id: "theme", tag: "ТЕМЫ", text: "Светлая ↔ тёмная: пять встроенных тем" },
      { id: "receipt", tag: "AI-АССИСТЕНТ", text: "Чек в плохом качестве и перевёрнут — LLM справляется даже с таким" },
      { id: "sql", tag: "БЕЗОПАСНОСТЬ", text: "Защита от SQL-инъекций: базовые атаки блокируются" },
      { id: "journal", tag: "ЦЕЛОСТНОСТЬ", text: "Журнал не пострадал — данные на месте" },
    ],
    en: [
      { id: "tour", tag: "ONBOARDING", text: "First visit: a built-in tour walks you through the interface" },
      { id: "demo", tag: "DATA", text: "60 days of demo data — one click away" },
      { id: "analytics", tag: "TRENDS", text: "Trends: daily spend, category shares and a month forecast" },
      { id: "theme", tag: "THEMES", text: "Light ↔ dark: five built-in themes" },
      { id: "receipt", tag: "AI ASSISTANT", text: "A low-quality, upside-down receipt — LLM handles it effortlessly" },
      { id: "sql", tag: "SECURITY", text: "SQL injection protection: basic attacks are safely rejected" },
      { id: "journal", tag: "INTEGRITY", text: "The journal stays intact — no data was harmed" },
    ],
  },
  "ai-knowledge-assistant": {
    ru: [
      { id: "intro", badge: "D", tag: "ДЕМО", text: "ИИ-ассистент по базе знаний: цитирует документы, считает и создаёт тикеты" },
      { id: "knowledge", tag: "БАЗА ЗНАНИЙ", text: "Загружаете PDF и Markdown — система сама режет их на фрагменты и индексирует" },
      { id: "citations", tag: "БЕЗ ГАЛЛЮЦИНАЦИЙ", text: "Гибридный поиск (вектор + ключевые слова) и ссылка на источник у каждого факта" },
      { id: "source", tag: "ПРОВЕРКА", text: "Любой ответ проверяется в один клик — открывается точный абзац из документа" },
      { id: "sandbox", tag: "ТОЧНЫЕ РАСЧЁТЫ", text: "Для формул запускаем Python в песочнице — без математических ошибок LLM" },
      { id: "tickets", tag: "ИНТЕГРАЦИИ", text: "Подключаем ваши API: бот сам создаёт тикет в helpdesk прямо из чата" },
      { id: "access", tag: "БЕЗОПАСНОСТЬ", text: "Жёсткое разграничение прав: закрытые документы отсекаются ещё до поиска" },
      { id: "honest", tag: "ЗАЩИТА ОТ ВЫДУМОК", text: "Нет данных или прав? Бот не фантазирует, а переводит на оператора" },
      { id: "agent", tag: "РОЛИ", text: "Один бот для всех ролей: сотруднику открывается внутренний регламент" },
      { id: "evals", tag: "КОНТРОЛЬ КАЧЕСТВА", text: "Автотесты перед релизом: замеряем точность, скорость и стоимость ответа" },
      { id: "outro", badge: "D", tag: "ЗАПУСК", text: "Соберём и запустим такого ассистента на ваших документах за 2–3 недели" },
    ],
    en: [
      { id: "knowledge", tag: "KNOWLEDGE BASE", text: "Upload PDFs or Markdown — the system auto-chunks and indexes them" },
      { id: "citations", tag: "NO HALLUCINATIONS", text: "Hybrid search (vector + BM25) with numbered citations for every fact" },
      { id: "source", tag: "VERIFY", text: "Verify any claim in one click — opens the exact paragraph with highlights" },
      { id: "sandbox", tag: "EXACT MATH", text: "Runs Python in an isolated sandbox for formulas — zero LLM math errors" },
      { id: "tickets", tag: "INTEGRATIONS", text: "Connects to your APIs: creates helpdesk tickets automatically from chat" },
      { id: "access", tag: "SECURITY", text: "Strict access control: internal docs are filtered out before search runs" },
      { id: "honest", tag: "HONEST FALLBACK", text: "No data or no access? It never guesses — hands off to a human agent" },
      { id: "agent", tag: "ROLES", text: "One bot, different permissions: agents get answers from internal playbooks" },
      { id: "evals", tag: "AUTOMATED EVALS", text: "We benchmark every release: retrieval hit rate, accuracy, latency, and cost" },
    ],
  },
};

const caps = CASES[caseId];
if (!caps) throw new Error(`unknown case "${caseId}", known: ${Object.keys(CASES).join(", ")}`);

// step numbers repeat the burned-in card numbering where the video has it;
// captions without a number keep the demo-chapter badge "D"
const CARD_NUMBERS = { "ai-knowledge-assistant": { knowledge: 1, citations: 2, source: 2, sandbox: 3, tickets: 4, access: 5, honest: 5, agent: 5, evals: 6 } };
const numbers = CARD_NUMBERS[caseId] ?? {};

const CARD_CSS = `
  :root {
    --ink: #2b2539;
    --ink-secondary: #625b72;
    --primary: #6f58c9;
    --pearl-soft: linear-gradient(105deg, #cfd8ff, #ddd0ff 30%, #f7d3ea 62%, #d3f1f8);
    --iridescent-edge: linear-gradient(140deg, #fff 10%, rgb(109 229 245 / 0.75) 32%, rgb(167 139 250 / 0.55) 52%, rgb(240 169 220 / 0.8) 72%, #fff 92%);
  }
  html, body { margin: 0; background: transparent; }
  body { display: flex; flex-direction: column; align-items: flex-start; gap: 90px; padding: 90px; }
  .shot { display: inline-block; padding: 84px; }
  .card {
    display: inline-flex; align-items: center; gap: 20px;
    padding: 17px 38px 19px 17px;
    border-radius: 24px;
    border: 1px solid transparent;
    background:
      linear-gradient(150deg, rgb(255 255 255 / 0.97), rgb(250 249 253 / 0.92) 55%, rgb(238 236 250 / 0.95)) padding-box,
      var(--iridescent-edge) border-box;
    box-shadow:
      inset 0 1px 0 rgb(255 255 255 / 0.95),
      inset 0 -12px 26px -18px rgb(167 139 250 / 0.55),
      0 1px 2px rgb(74 56 120 / 0.1),
      0 36px 68px -26px rgb(74 56 120 / 0.5);
  }
  .badge {
    width: 58px; height: 58px; border-radius: 999px; flex: none;
    display: flex; align-items: center; justify-content: center;
    background: var(--pearl-soft); background-size: 180% 100%;
    color: var(--ink);
    font: 600 17px/1 "IBM Plex Mono", ui-monospace, monospace;
    box-shadow:
      inset 0 1px 0 rgb(255 255 255 / 0.95),
      inset 0 0 0 1px rgb(143 118 232 / 0.38),
      0 12px 24px -14px rgb(111 88 201 / 0.6);
  }
  .col { display: flex; flex-direction: column; gap: 8px; padding-top: 1px; min-width: 0; }
  .tag {
    font: 500 14.5px/1 "IBM Plex Mono", ui-monospace, monospace;
    letter-spacing: 0.14em; text-transform: uppercase;
    color: var(--ink-secondary); white-space: nowrap;
  }
  .tag b { color: var(--primary); font-weight: 600; }
  .text {
    font: 600 33px/1.2 Manrope, sans-serif;
    letter-spacing: -0.012em; color: var(--ink); white-space: nowrap;
    font-feature-settings: "ss01", "cv11";
  }
`;

const html = `<!doctype html><html><head><meta charset="utf-8">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Manrope:wght@500;600;700;800&family=IBM+Plex+Mono:wght@500;600&display=swap" rel="stylesheet">
<style>${CARD_CSS}</style></head><body>
${Object.entries(caps)
  .map(([locale, list]) =>
    list
      .map((cap, i) => {
        const n = cap.badge ?? (numbers[cap.id] !== undefined ? String(numbers[cap.id]).padStart(2, "0") : String(i + 1).padStart(2, "0"));
        return `<div class="shot" id="${locale}-${cap.id}"><div class="card">` +
          `<div class="badge">${n}</div>` +
          `<div class="col"><span class="tag"><b>[${n}]</b>&nbsp;&nbsp;${cap.tag}</span>` +
          `<span class="text">${cap.text}</span></div></div></div>`;
      })
      .join("\n"),
  )
  .join("\n")}
</body></html>`;

const tmpHtml = join(REC_ROOT, `captions-${caseId}.html`);
mkdirSync(join(REC_ROOT, "captions"), { recursive: true });
writeFileSync(tmpHtml, html);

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
const page = await browser.newPage({ viewport: { width: 2800, height: 4400 }, deviceScaleFactor: 2 });
await page.goto(`file:///${tmpHtml.replace(/\\/g, "/")}`, { waitUntil: "networkidle", timeout: 60000 });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(400);

let count = 0;
const widths = [];
for (const [locale, list] of Object.entries(caps)) {
  const dir = join(REC_ROOT, "captions", caseId, locale);
  mkdirSync(dir, { recursive: true });
  for (const cap of list) {
    const el = page.locator(`#${locale}-${cap.id}`);
    await el.screenshot({ path: join(dir, `${cap.id}.png`), omitBackground: true });
    const card = el.locator(".card");
    const box = await card.boundingBox();
    widths.push(`${locale}/${cap.id}: ${Math.round(box.width)}px`);
    count++;
  }
}
await browser.close();
console.log(`rendered ${count} caption PNGs -> ${join(REC_ROOT, "captions", caseId)}`);
const tooWide = widths.filter((w) => parseInt(w) > 1720);
console.log(widths.join("\n"));
if (tooWide.length) console.log(`!! wider than 1720px (check wrapping): ${tooWide.join(", ")}`);
