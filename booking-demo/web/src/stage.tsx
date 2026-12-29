import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "./base.css";
import "./stage.css";
import { request } from "./telegram.ts";

type Button = { text: string; callback_data?: string; web_app?: { url: string } };
type Message = { id: number; from: "user" | "bot"; text: string; keyboard?: Button[][]; time: string };
type State = { messages: Message[]; initData: string; adminKey: string };

function Stage() {
  const [state, setState] = useState<State>();
  const [sheet, setSheet] = useState("");
  const [open, setOpen] = useState(false);
  const feed = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const load = () => request<State>("/emulator/state").then((next) => setState((old) => (old?.messages.length === next.messages.length ? old : next)));
    load();
    const timer = setInterval(load, 200);
    const onMessage = (event: MessageEvent) => {
      if (event.origin === location.origin && String(event.data).includes("web_app_close")) setOpen(false);
    };
    addEventListener("message", onMessage);
    return () => {
      clearInterval(timer);
      removeEventListener("message", onMessage);
    };
  }, []);

  useEffect(() => {
    feed.current?.scrollTo(0, feed.current.scrollHeight);
  }, [state]);

  const press = (button: Button) => {
    if (button.web_app) {
      setSheet(`${new URL(button.web_app.url).pathname}?v=${Date.now()}#${new URLSearchParams({ tgWebAppData: state!.initData, tgWebAppVersion: "8.0", tgWebAppPlatform: "web" })}`);
      setTimeout(() => setOpen(true), 150);
      return;
    }
    request("/emulator/callback", { method: "POST", body: JSON.stringify({ data: button.callback_data }) });
  };

  if (!state) return null;
  return (
    <div className="stage" id="stage">
      <div className="badge">Демо-проект</div>
      <section className="phone">
        <div className="screen">
          <div className="bar"><i>Л</i><div><b>Студия «Лён»</b><small>бот</small></div></div>
          <div className="feed" ref={feed}>
            {state.messages.map((message) => (
              <div key={message.id} className={`msg ${message.from}`}>
                <div className="bubble">{message.text}<small>{message.time}</small></div>
                {message.keyboard && <div className="keys">{message.keyboard.map((row, index) => <div key={index}>{row.map((button) => <button key={button.text} onClick={() => press(button)}>{button.text}</button>)}</div>)}</div>}
              </div>
            ))}
          </div>
          <div className="input">Сообщение</div>
          <div className={`sheet ${open ? "open" : ""}`}>{sheet && <iframe key={sheet} name="app" title="Mini App" src={sheet} />}</div>
        </div>
      </section>
      <section className="browser">
        <header><i /><i /><i /><span>Админка студии</span></header>
        <iframe name="admin" title="Админка" src={`/admin.html#key=${state.adminKey}`} />
      </section>
      <div className="caption hidden" id="caption" />
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<Stage />);
