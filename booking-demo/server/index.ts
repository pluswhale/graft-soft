import { serve } from "@hono/node-server";
import { createApp } from "./app.ts";
import { createBot } from "./bot.ts";
import { createStore } from "./store.ts";

function required(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required`);
  return value;
}

const token = required("BOT_TOKEN");
const store = createStore(process.env.DB_FILE ?? "booking.db");
const notify = createBot({
  token,
  webAppUrl: required("WEBAPP_URL"),
  adminChatId: Number(process.env.ADMIN_CHAT_ID) || undefined,
  store,
});

serve({ fetch: createApp({ token, adminKey: required("ADMIN_KEY"), store, notify }).fetch, port: Number(process.env.PORT ?? 8080) });
notify.bot.start({ onStart: (me) => console.log(`bot @${me.username} started`) });
