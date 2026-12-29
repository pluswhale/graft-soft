import { DatabaseSync } from "node:sqlite";
import { availableDays, closeAt, masters, openAt, services, slotStep } from "./catalog.ts";

export type Status = "new" | "confirmed" | "cancelled";
export type Booking = {
  id: number;
  userId: number;
  client: string;
  serviceId: string;
  masterId: string;
  day: string;
  start: number;
  minutes: number;
  price: number;
  status: Status;
};
export type BookingInput = Pick<Booking, "userId" | "client" | "serviceId" | "masterId" | "day" | "start">;

export class BookingError extends Error {}

export function createStore(file: string) {
  const db = new DatabaseSync(file);
  db.exec(`CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    userId INTEGER NOT NULL,
    client TEXT NOT NULL,
    serviceId TEXT NOT NULL,
    masterId TEXT NOT NULL,
    day TEXT NOT NULL,
    start INTEGER NOT NULL,
    minutes INTEGER NOT NULL,
    price INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'new'
  )`);

  const row = (value: unknown) => ({ ...(value as Booking) });

  function busy(masterId: string, day: string) {
    return db
      .prepare("SELECT start, minutes FROM bookings WHERE masterId = ? AND day = ? AND status != 'cancelled'")
      .all(masterId, day) as { start: number; minutes: number }[];
  }

  function find(serviceId: string, masterId: string) {
    const service = services.find((item) => item.id === serviceId);
    const master = masters.find((item) => item.id === masterId);
    if (!service || !master || !master.services.includes(serviceId)) throw new BookingError("Мастер не делает эту услугу");
    return service;
  }

  function slots(serviceId: string, masterId: string, day: string) {
    const service = find(serviceId, masterId);
    if (!availableDays().includes(day)) throw new BookingError("На эту дату запись закрыта");
    const taken = busy(masterId, day);
    const result: { start: number; free: boolean }[] = [];
    for (let start = openAt; start + service.minutes <= closeAt; start += slotStep) {
      const free = taken.every((item) => start + service.minutes <= item.start || start >= item.start + item.minutes);
      result.push({ start, free });
    }
    return result;
  }

  return {
    slots,
    create(input: BookingInput) {
      const service = find(input.serviceId, input.masterId);
      if (!slots(input.serviceId, input.masterId, input.day).some((slot) => slot.start === input.start && slot.free)) {
        throw new BookingError("Это время уже занято. Выберите другое");
      }
      const { lastInsertRowid } = db
        .prepare(
          "INSERT INTO bookings (userId, client, serviceId, masterId, day, start, minutes, price) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .run(input.userId, input.client, input.serviceId, input.masterId, input.day, input.start, service.minutes, service.price);
      return this.get(Number(lastInsertRowid))!;
    },
    get(id: number) {
      const value = db.prepare("SELECT * FROM bookings WHERE id = ?").get(id);
      return value ? row(value) : undefined;
    },
    forUser(userId: number) {
      return db
        .prepare("SELECT * FROM bookings WHERE userId = ? AND status != 'cancelled' ORDER BY day, start")
        .all(userId)
        .map(row);
    },
    all() {
      return db.prepare("SELECT * FROM bookings ORDER BY day, start").all().map(row);
    },
    setStatus(id: number, status: Status) {
      db.prepare("UPDATE bookings SET status = ? WHERE id = ? AND status != 'cancelled'").run(status, id);
      return this.get(id);
    },
  };
}

export type Store = ReturnType<typeof createStore>;
