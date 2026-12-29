import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import type { Master, Service } from "../../server/catalog.ts";
import { formatDay, formatTime } from "../../server/catalog.ts";
import "./base.css";
import "./index.css";
import { initData, request, webApp } from "./telegram.ts";

type Catalog = { services: Service[]; masters: Master[]; days: string[] };
type Slot = { start: number; free: boolean };

const rub = (value: number) => `${value.toLocaleString("ru-RU")} ₽`;
const weekday = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString("ru-RU", { weekday: "short" });

function App() {
  const [catalog, setCatalog] = useState<Catalog>();
  const [step, setStep] = useState(0);
  const [service, setService] = useState<Service>();
  const [master, setMaster] = useState<Master>();
  const [day, setDay] = useState("");
  const [slots, setSlots] = useState<Slot[]>([]);
  const [start, setStart] = useState<number>();
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    webApp?.ready();
    webApp?.expand();
    request<Catalog>("/api/catalog")
      .then((value) => {
        setCatalog(value);
        setDay(value.days[0] ?? "");
      })
      .catch((reason) => setError(reason.message));
  }, []);

  useEffect(() => {
    if (step !== 2 || !service || !master || !day) return;
    let current = true;
    setStart(undefined);
    request<Slot[]>(`/api/slots?${new URLSearchParams({ service: service.id, master: master.id, day })}`)
      .then((value) => current && setSlots(value))
      .catch((reason) => current && setError(reason.message));
    return () => {
      current = false;
    };
  }, [step, service, master, day]);

  const go = (next: number) => {
    setError("");
    setStep(next);
    scrollTo(0, 0);
  };

  async function book() {
    setSending(true);
    setError("");
    try {
      await request("/api/bookings", {
        method: "POST",
        headers: { "x-init-data": initData },
        body: JSON.stringify({ serviceId: service!.id, masterId: master!.id, day, start }),
      });
      webApp?.HapticFeedback?.impactOccurred("medium");
      go(4);
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="app">
      <header className="brand">
        {step > 0 && step < 4 ? (
          <button className="back" aria-label="Назад" onClick={() => go(step - 1)}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m15 5-7 7 7 7" /></svg>
          </button>
        ) : (
          <b>Лён</b>
        )}
        {step < 4 && <div className="steps">{[0, 1, 2, 3].map((item) => <i key={item} className={item <= step ? "on" : ""} />)}</div>}
      </header>

      <div className="view" key={step}>
        {step === 0 && (
          <>
            <h1>Что будем делать?</h1>
            <div className="list">
              {catalog?.services.map((item) => (
                <button className="row" key={item.id} data-id={item.id} onClick={() => { setService(item); go(1); }}>
                  <span className="icon" style={{ background: item.tone }}>{item.title[0]}</span>
                  <span className="grow"><b>{item.title}</b><small>{item.note}<br />{item.minutes} мин</small></span>
                  <span className="price">{rub(item.price)}</span>
                </button>
              ))}
            </div>
          </>
        )}
        {step === 1 && (
          <>
            <h1>К какому мастеру?</h1>
            <div className="list">
              {catalog?.masters.filter((item) => item.services.includes(service!.id)).map((item) => (
                <button className="row" key={item.id} data-id={item.id} onClick={() => { setMaster(item); go(2); }}>
                  <span className="icon round" style={{ background: item.tone }}>{item.name[0]}</span>
                  <span className="grow"><b>{item.name}</b><small>{item.role}</small></span>
                </button>
              ))}
            </div>
          </>
        )}
        {step === 2 && (
          <>
            <h1>Когда удобно?</h1>
            <div className="days">
              {catalog?.days.map((item) => (
                <button key={item} className={`day ${item === day ? "on" : ""}`} onClick={() => setDay(item)}>
                  <small>{weekday(item)}</small><b>{Number(item.slice(-2))}</b>
                </button>
              ))}
            </div>
            <div className="slots">
              {slots.map((item) => (
                <button key={item.start} disabled={!item.free} data-start={item.start} className={`slot ${item.start === start ? "on" : ""}`} onClick={() => setStart(item.start)}>
                  {formatTime(item.start)}
                </button>
              ))}
            </div>
          </>
        )}
        {step === 3 && (
          <>
            <h1>Всё верно?</h1>
            <div className="ticket">
              <div><span>Услуга</span><b>{service!.title}</b></div>
              <div><span>Мастер</span><b>{master!.name}</b></div>
              <div><span>Когда</span><b>{formatDay(day)}<br />{formatTime(start!)}</b></div>
              <div><span>Стоимость</span><b>{rub(service!.price)}</b></div>
            </div>
          </>
        )}
        {step === 4 && (
          <div className="done">
            <div className="mark"><svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg></div>
            <h1>Вы записаны</h1>
            <p className="muted">Подробности пришли в чат с ботом.</p>
          </div>
        )}
        {error && <p className="error" role="alert">{error}</p>}
      </div>

      {step === 2 && <div className="cta"><button disabled={start === undefined} onClick={() => go(3)}>Продолжить</button></div>}
      {step === 3 && <div className="cta"><button disabled={sending} onClick={book}>Записаться</button></div>}
      {step === 4 && <div className="cta"><button onClick={() => webApp?.close()}>Вернуться в чат</button></div>}
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
