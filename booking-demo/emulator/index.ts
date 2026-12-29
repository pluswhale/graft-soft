import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { createApp } from "../server/app.ts";
import { createInitData } from "../server/auth.ts";
import { createBot } from "../server/bot.ts";
import { availableDays } from "../server/catalog.ts";
import { createStore } from "../server/store.ts";

type Message = { id: number; from: "user" | "bot"; text: string; keyboard?: unknown; time: string };

const port = Number(process.env.PORT ?? 8090);
const token = "100:local-emulator";
const adminKey = "local-demo";
const user = { id: 501, first_name: "Мария" };
const messages: Message[] = [];
const updates: Record<string, unknown>[] = [];
let updateId = 1;
let messageId = 1;

const push = (from: Message["from"], text: string, keyboard?: unknown) => {
  const time = new Date().toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
  const message = { id: messageId++, from, text, keyboard, time };
  messages.push(message);
  return message;
};
const chat = { id: user.id, type: "private", first_name: user.first_name };
const wire = (message: Message) => ({ message_id: message.id, date: Math.floor(Date.now() / 1000), chat, text: message.text });

const emulator = new Hono();

emulator.post(`/bot${token}/:method`, async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const ok = (result: unknown) => c.json({ ok: true, result });
  switch (c.req.param("method")) {
    case "getMe":
      return ok({ id: 100, is_bot: true, first_name: "Студия «Лён»", username: "len_demo_bot" });
    case "getUpdates": {
      const offset = Number(body.offset ?? 0);
      const deadline = Date.now() + 20_000;
      while (Date.now() < deadline) {
        const pending = updates.filter((item) => Number(item.update_id) >= offset);
        if (pending.length) return ok(pending);
        await new Promise((resolve) => setTimeout(resolve, 60));
      }
      return ok([]);
    }
    case "sendMessage":
      if (Number(body.chat_id) !== user.id) return ok({ message_id: 0, date: 0, chat, text: body.text });
      return ok(wire(push("bot", body.text, body.reply_markup?.inline_keyboard)));
    default:
      return ok(true);
  }
});

emulator.get("/emulator/state", (c) => c.json({ messages, initData: createInitData(user, token), adminKey }));
emulator.post("/emulator/message", async (c) => {
  const { text } = await c.req.json();
  const message = push("user", text);
  const entities = text.startsWith("/") ? [{ type: "bot_command", offset: 0, length: text.length }] : undefined;
  updates.push({ update_id: updateId++, message: { ...wire(message), from: { ...user, is_bot: false }, entities } });
  return c.json({ ok: true });
});
emulator.post("/emulator/callback", async (c) => {
  const { data } = await c.req.json();
  updates.push({
    update_id: updateId++,
    callback_query: { id: String(updateId), from: { ...user, is_bot: false }, chat_instance: "1", data, message: wire(messages.at(-1)!) },
  });
  return c.json({ ok: true });
});

const store = createStore(":memory:");
const [first, second] = availableDays() as [string, string];
const seed = (client: string, serviceId: string, masterId: string, day: string, hour: number, confirmed = true) => {
  const booking = store.create({ userId: 900, client, serviceId, masterId, day, start: hour * 60 });
  if (confirmed) store.setStatus(booking.id, "confirmed");
};
seed("Ольга", "color", "vera", first, 11);
seed("Илья", "cut", "mark", first, 12);
seed("Дарья", "care", "anna", first, 13);
seed("Светлана", "cut", "anna", first, 16, false);
seed("Павел", "cut", "mark", second, 18, false);

const notify = createBot({ token, webAppUrl: `http://localhost:${port}/index.html`, apiRoot: `http://localhost:${port}`, store });
emulator.route("/", createApp({ token, adminKey, store, notify }));

serve({ fetch: emulator.fetch, port }, () => {
  console.log(`demo: http://localhost:${port}/stage.html`);
  notify.bot.start();
});
