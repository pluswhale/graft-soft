import { serveStatic } from "@hono/node-server/serve-static";
import { Hono, type Context } from "hono";
import { readInitData, sameSecret } from "./auth.ts";
import type { createBot } from "./bot.ts";
import { availableDays, masters, services } from "./catalog.ts";
import { BookingError, type Store } from "./store.ts";

type Options = { token: string; adminKey: string; store: Store; notify: Pick<ReturnType<typeof createBot>, "booked" | "remind"> };

export function createApp({ token, adminKey, store, notify }: Options) {
  const app = new Hono();
  const client = (c: Context) => readInitData(c.req.header("x-init-data") ?? "", token);

  app.onError((error, c) => {
    if (error instanceof BookingError) return c.json({ error: error.message }, 409);
    console.error(error);
    return c.json({ error: "Что-то пошло не так. Попробуйте ещё раз" }, 500);
  });

  app.get("/api/catalog", (c) => c.json({ services, masters, days: availableDays() }));

  app.get("/api/slots", (c) => {
    const { service = "", master = "", day = "" } = c.req.query();
    return c.json(store.slots(service, master, day));
  });

  app.post("/api/bookings", async (c) => {
    const user = client(c);
    if (!user) return c.json({ error: "Откройте запись из Telegram" }, 401);
    const { serviceId, masterId, day, start } = await c.req.json();
    const booking = store.create({
      userId: user.id,
      client: user.first_name,
      serviceId: String(serviceId),
      masterId: String(masterId),
      day: String(day),
      start: Number(start),
    });
    notify.booked(booking).catch((error) => console.error("notify failed", error.message));
    return c.json(booking, 201);
  });

  app.use("/api/admin/*", async (c, next) => {
    if (!sameSecret(c.req.header("x-admin-key") ?? "", adminKey)) return c.json({ error: "Нет доступа" }, 401);
    await next();
  });

  app.get("/api/admin/bookings", (c) => c.json(store.all()));

  app.post("/api/admin/bookings/:id/:action", async (c) => {
    const booking = store.get(Number(c.req.param("id")));
    if (!booking || booking.status === "cancelled") return c.json({ error: "Запись не найдена" }, 404);
    if (c.req.param("action") === "remind") await notify.remind(booking);
    else if (c.req.param("action") === "confirm") store.setStatus(booking.id, "confirmed");
    else return c.json({ error: "Неизвестное действие" }, 400);
    return c.json(store.get(booking.id));
  });

  app.use("/*", serveStatic({ root: "./dist" }));
  return app;
}
