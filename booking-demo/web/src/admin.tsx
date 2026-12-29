import { useCallback, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { formatDay, formatTime, masters, services } from "../../server/catalog.ts";
import type { Booking, Status } from "../../server/store.ts";
import "./base.css";
import "./admin.css";
import { request } from "./telegram.ts";

const labels: Record<Status, string> = { new: "Новая", confirmed: "Подтверждена", cancelled: "Отменена" };
const headers = { "x-admin-key": new URLSearchParams(location.hash.slice(1)).get("key") ?? "" };

function Admin() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [error, setError] = useState("");
  const known = useRef<Set<number> | null>(null);

  const load = useCallback(async () => {
    try {
      const list = await request<Booking[]>("/api/admin/bookings", { headers });
      known.current ??= new Set(list.map((item) => item.id));
      setBookings(list);
      setError("");
    } catch (reason) {
      setError((reason as Error).message);
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 1000);
    return () => clearInterval(timer);
  }, [load]);

  if (error) return <p className="error" role="alert">{error}</p>;

  const active = bookings.filter((item) => item.status !== "cancelled");
  const days = [...new Set(bookings.map((item) => item.day))];

  return (
    <main className="admin">
      <header className="top">
        <div><h1>Журнал записей</h1><p>Обновляется сам, перезагружать не нужно</p></div>
      </header>
      <section className="stats">
        <div className="stat"><span>Записей на неделю</span><b data-stat="count">{active.length}</b></div>
        <div className="stat"><span>Ждут подтверждения</span><b>{active.filter((item) => item.status === "new").length}</b></div>
        <div className="stat"><span>Сумма записей</span><b>{active.reduce((sum, item) => sum + item.price, 0).toLocaleString("ru-RU")} ₽</b></div>
      </section>
      <section className="board">
        {days.map((day) => (
          <div key={day}>
            <div className="group">{formatDay(day)}</div>
            {bookings.filter((item) => item.day === day).map((item) => (
              <div key={item.id} data-client={item.client} className={`line ${item.status} ${known.current?.has(item.id) ? "" : "fresh"}`}>
                <time>{formatTime(item.start)}</time>
                <div><b>{item.client}</b><small>{item.price.toLocaleString("ru-RU")} ₽</small></div>
                <div>{services.find((value) => value.id === item.serviceId)?.title}<small>{masters.find((value) => value.id === item.masterId)?.name}</small></div>
                <span className={`tag ${item.status}`}>{labels[item.status]}</span>
                {item.status === "new" && (
                  <button className="act" onClick={() => request(`/api/admin/bookings/${item.id}/remind`, { method: "POST", headers }).catch((reason) => setError(reason.message))}>
                    Напомнить
                  </button>
                )}
              </div>
            ))}
          </div>
        ))}
      </section>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<Admin />);
