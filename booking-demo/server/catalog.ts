export type Service = { id: string; title: string; note: string; minutes: number; price: number; tone: string };
export type Master = { id: string; name: string; role: string; tone: string; services: string[] };

export const services: Service[] = [
  { id: "cut", title: "Стрижка", note: "Мытьё и укладка входят", minutes: 60, price: 2400, tone: "#dfe8dc" },
  { id: "color", title: "Окрашивание", note: "В один тон, с уходом", minutes: 120, price: 5800, tone: "#f3ddd0" },
  { id: "care", title: "Уход для волос", note: "Восстановление и блеск", minutes: 60, price: 3200, tone: "#e9e2f2" },
  { id: "style", title: "Укладка", note: "На каждый день или праздник", minutes: 30, price: 1500, tone: "#f4e9c9" },
];

export const masters: Master[] = [
  { id: "anna", name: "Анна", role: "Стилист", tone: "#c9774f", services: ["cut", "color", "care", "style"] },
  { id: "vera", name: "Вера", role: "Колорист", tone: "#6d7fb3", services: ["color", "care"] },
  { id: "mark", name: "Марк", role: "Парикмахер", tone: "#3f7a68", services: ["cut", "style"] },
];

export const openAt = 10 * 60;
export const closeAt = 20 * 60;
export const slotStep = 60;
export const daysAhead = 7;

export function formatTime(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

export function formatDay(date: string) {
  return new Date(`${date}T12:00:00`).toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long" });
}

export function toDateKey(date: Date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}

export function availableDays(now = new Date()) {
  return Array.from({ length: daysAhead }, (_, index) => {
    const day = new Date(now);
    day.setDate(day.getDate() + index + 1);
    return toDateKey(day);
  });
}
