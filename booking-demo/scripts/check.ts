import assert from "node:assert/strict";
import { createApp } from "../server/app.ts";
import { createInitData, readInitData } from "../server/auth.ts";
import { availableDays } from "../server/catalog.ts";
import { createStore } from "../server/store.ts";

const token = "1:test";
const store = createStore(":memory:");
const sent: string[] = [];
const app = createApp({
  token,
  adminKey: "key",
  store,
  notify: { booked: async () => void sent.push("booked"), remind: async () => void sent.push("remind") },
});
const day = availableDays()[0]!;
const book = (initData: string, start = 600, serviceId = "cut", masterId = "anna", date = day) =>
  app.request("/api/bookings", {
    method: "POST",
    headers: { "content-type": "application/json", "x-init-data": initData },
    body: JSON.stringify({ serviceId, masterId, day: date, start }),
  });
const good = createInitData({ id: 7, first_name: "Мария" }, token);

assert.equal((await book("")).status, 401);
assert.equal((await book(good.replace("7", "8"))).status, 401);
assert.equal((await book(createInitData({ id: 7, first_name: "x" }, "2:other"))).status, 401);
assert.equal(readInitData(good, token)?.id, 7);
assert.equal((await book(good)).status, 201);
assert.equal((await book(good)).status, 409);
assert.equal((await book(good, 605)).status, 409);
assert.equal((await book(good, 600, "color")).status, 409);
assert.equal((await book(good, 660, "cut", "vera")).status, 409);
assert.equal((await book(good, 660, "cut", "anna", "2020-01-01")).status, 409);
const both = await Promise.all([book(good, 780), book(good, 780)]);
assert.deepEqual(both.map((item) => item.status).sort(), [201, 409]);
assert.equal((await app.request("/api/admin/bookings")).status, 401);
assert.equal((await app.request("/api/admin/bookings/1/remind", { method: "POST", headers: { "x-admin-key": "key" } })).status, 200);
store.setStatus(1, "cancelled");
assert.equal((await app.request("/api/admin/bookings/1/remind", { method: "POST", headers: { "x-admin-key": "key" } })).status, 404);
assert.equal((await book(good)).status, 201);
assert.equal(sent.filter((item) => item === "remind").length, 1);
console.log("all checks passed");
