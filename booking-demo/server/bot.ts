import { Bot, InlineKeyboard } from "grammy";
import { formatDay, formatTime, masters, services } from "./catalog.ts";
import type { Booking, Store } from "./store.ts";

type Options = { token: string; webAppUrl: string; adminChatId?: number; apiRoot?: string; store: Store };

export function describe(booking: Booking) {
  const service = services.find((item) => item.id === booking.serviceId)!;
  const master = masters.find((item) => item.id === booking.masterId)!;
  return `${service.title}, мастер ${master.name}\n${formatDay(booking.day)}, ${formatTime(booking.start)}`;
}

export function createBot({ token, webAppUrl, adminChatId, apiRoot, store }: Options) {
  const bot = new Bot(token, apiRoot ? { client: { apiRoot } } : undefined);
  const menu = () =>
    new InlineKeyboard().webApp("Записаться", webAppUrl).row().text("Мои записи", "mine").text("Цены", "prices");
  const manage = (id: number) => new InlineKeyboard().text("Отменить запись", `cancel:${id}`);

  bot.command("start", (ctx) =>
    ctx.reply(`Здравствуйте, ${ctx.from?.first_name ?? "гость"}!\nЭто студия «Лён». Запишу вас к мастеру за минуту.`, {
      reply_markup: menu(),
    }),
  );

  bot.callbackQuery("prices", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply(services.map((item) => `${item.title}: ${item.price.toLocaleString("ru-RU")} ₽`).join("\n"), {
      reply_markup: menu(),
    });
  });

  bot.callbackQuery("mine", async (ctx) => {
    await ctx.answerCallbackQuery();
    const list = store.forUser(ctx.from.id);
    if (!list.length) return void (await ctx.reply("У вас пока нет записей.", { reply_markup: menu() }));
    for (const booking of list) await ctx.reply(describe(booking), { reply_markup: manage(booking.id) });
  });

  bot.callbackQuery(/^(cancel|come):(\d+)$/, async (ctx) => {
    const [, action, id] = ctx.match as RegExpMatchArray;
    const booking = store.get(Number(id));
    await ctx.answerCallbackQuery();
    if (!booking || booking.userId !== ctx.from.id || booking.status === "cancelled") {
      return void (await ctx.reply("Эта запись уже неактивна.", { reply_markup: menu() }));
    }
    if (action === "come") {
      store.setStatus(booking.id, "confirmed");
      return void (await ctx.reply("Спасибо! Ждём вас."));
    }
    store.setStatus(booking.id, "cancelled");
    await ctx.reply("Запись отменена. Время снова свободно.", { reply_markup: menu() });
    if (adminChatId) await bot.api.sendMessage(adminChatId, `Отмена: ${booking.client}\n${describe(booking)}`);
  });

  bot.on("message:text", (ctx) => ctx.reply("Выберите, что нужно:", { reply_markup: menu() }));

  bot.catch((error) => console.error("bot error", error.message));

  return {
    bot,
    async booked(booking: Booking) {
      await bot.api.sendMessage(booking.userId, `Вы записаны!\n\n${describe(booking)}\n\nЕсли планы изменятся, отмените запись кнопкой ниже.`, {
        reply_markup: manage(booking.id),
      });
      if (adminChatId) await bot.api.sendMessage(adminChatId, `Новая запись: ${booking.client}\n${describe(booking)}`);
    },
    async remind(booking: Booking) {
      await bot.api.sendMessage(booking.userId, `Напоминаю о записи:\n\n${describe(booking)}\n\nВы придёте?`, {
        reply_markup: new InlineKeyboard().text("Приду", `come:${booking.id}`).text("Отменить", `cancel:${booking.id}`),
      });
    },
  };
}
