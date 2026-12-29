import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { chromium, type FrameLocator, type Locator, type Page } from "playwright";

const port = 8091;
const out = "output";
const frames = `${out}/frames`;
rmSync(out, { recursive: true, force: true });
mkdirSync(frames, { recursive: true });

const server = spawn(process.execPath, ["emulator/index.ts"], { env: { ...process.env, PORT: String(port) }, stdio: "inherit" });
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function run(page: Page) {
  const phone: FrameLocator = page.frameLocator("iframe[name=app]");
  const admin: FrameLocator = page.frameLocator("iframe[name=admin]");
  const caption = (text: string) =>
    page.evaluate((value) => {
      const node = document.getElementById("caption")!;
      node.classList.add("hidden");
      setTimeout(() => {
        node.textContent = value;
        node.classList.toggle("hidden", !value);
      }, 250);
    }, text);
  const tap = async (target: Locator, pause = 900) => {
    await target.waitFor();
    await wait(250);
    const box = (await target.boundingBox())!;
    await page.evaluate(([x, y]) => {
      const dot = Object.assign(document.createElement("div"), { className: "tap" });
      dot.style.left = `${x}px`;
      dot.style.top = `${y}px`;
      document.getElementById("stage")!.append(dot);
      setTimeout(() => dot.remove(), 650);
    }, [box.x + box.width / 2, box.y + box.height / 2] as const);
    await wait(180);
    await target.click();
    await wait(pause);
  };
  const shot = (name: string) => page.screenshot({ path: `${out}/${name}.png` });

  await admin.locator("[data-stat=count]").waitFor();
  await caption("Клиент пишет боту в Telegram");
  await wait(1400);
  await page.request.post(`http://localhost:${port}/emulator/message`, { data: { text: "/start" } });
  await page.getByRole("button", { name: "Записаться" }).waitFor();
  await wait(2000);
  await shot("01-chat");
  await caption("Запись открывается прямо в чате");
  await tap(page.getByRole("button", { name: "Записаться" }), 1900);
  await shot("02-services");
  await tap(phone.locator("[data-id=cut]"), 1400);
  await shot("03-masters");
  await tap(phone.locator("[data-id=anna]"), 600);
  await caption("Занятое время выбрать нельзя");
  await wait(2200);
  await shot("04-slots");
  await tap(phone.locator("[data-start='840']"), 700);
  await tap(phone.getByRole("button", { name: "Продолжить" }), 1700);
  await shot("05-confirm");
  await caption("Запись сразу появляется у администратора");
  await tap(phone.getByRole("button", { name: "Записаться" }), 2600);
  await admin.locator("[data-client='Мария']").waitFor();
  await shot("06-booked");
  await tap(phone.getByRole("button", { name: "Вернуться в чат" }), 2600);
  await shot("07-message");
  await caption("Напоминание уходит одной кнопкой");
  await tap(admin.locator("[data-client='Мария']").getByRole("button", { name: "Напомнить" }), 2400);
  await shot("08-reminder");
  await caption("Клиент подтвердил, статус обновился сам");
  await tap(page.getByRole("button", { name: "Приду" }), 3000);
  await admin.locator("[data-client='Мария'] .tag.confirmed").waitFor();
  await shot("09-confirmed");
  await caption("Бот, Mini App и админка: одна система");
  await wait(3000);
}

try {
  await wait(1200);
  const browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1200 }, locale: "ru-RU" });
  page.on("pageerror", (error) => console.error("page error", error.message));
  await page.goto(`http://localhost:${port}/stage.html`);
  await page.evaluate(() => document.fonts.ready);
  const session = await page.context().newCDPSession(page);
  const times: number[] = [];
  session.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
    writeFileSync(`${frames}/${String(times.length).padStart(5, "0")}.jpg`, Buffer.from(data, "base64"));
    times.push(metadata.timestamp!);
    session.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
  });
  await session.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: 1920, maxHeight: 1200 });
  await run(page);
  await session.send("Page.stopScreencast");
  const list = times.map((time, index) => `file 'frames/${String(index).padStart(5, "0")}.jpg'\nduration ${Math.max(0.01, (times[index + 1] ?? time + 3) - time).toFixed(4)}`);
  list.push(`file 'frames/${String(times.length - 1).padStart(5, "0")}.jpg'`);
  writeFileSync(`${out}/frames.txt`, list.join("\n"));
  await browser.close();
  const result = spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-i", `${out}/frames.txt`, "-vf", "fps=30,format=yuv420p", "-c:v", "libx264", "-preset", "fast", "-crf", "19", "-movflags", "+faststart", `${out}/booking.mp4`], { stdio: "inherit" });
  console.log("frames", times.length, "ffmpeg", result.status);
} finally {
  server.kill();
}
