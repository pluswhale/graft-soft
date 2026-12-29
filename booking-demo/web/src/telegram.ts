type WebApp = { initData: string; ready(): void; expand(): void; close(): void; HapticFeedback?: { impactOccurred(style: string): void } };

export const webApp = (window as unknown as { Telegram?: { WebApp?: WebApp } }).Telegram?.WebApp;
export const initData = webApp?.initData || new URLSearchParams(location.hash.slice(1)).get("tgWebAppData") || "";

export async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(path, { ...init, headers: { "content-type": "application/json", ...init.headers } });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error ?? "Ошибка сети");
  return body;
}
