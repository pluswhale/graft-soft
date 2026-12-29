import { createHmac, timingSafeEqual } from "node:crypto";

export type TelegramUser = { id: number; first_name: string };

const maxAgeSeconds = 24 * 60 * 60;

function sign(params: URLSearchParams, token: string) {
  const body = [...params.entries()]
    .filter(([key]) => key !== "hash")
    .map(([key, value]) => `${key}=${value}`)
    .sort()
    .join("\n");
  const secret = createHmac("sha256", "WebAppData").update(token).digest();
  return createHmac("sha256", secret).update(body).digest("hex");
}

export function createInitData(user: TelegramUser, token: string) {
  const params = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), user: JSON.stringify(user) });
  params.set("hash", sign(params, token));
  return params.toString();
}

export function readInitData(raw: string, token: string): TelegramUser | null {
  const params = new URLSearchParams(raw);
  const received = Buffer.from(params.get("hash") ?? "", "hex");
  const expected = Buffer.from(sign(params, token), "hex");
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) return null;
  if (Date.now() / 1000 - Number(params.get("auth_date")) > maxAgeSeconds) return null;
  return JSON.parse(params.get("user") ?? "null");
}

export function sameSecret(left: string, right: string) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length > 0 && a.length === b.length && timingSafeEqual(a, b);
}
