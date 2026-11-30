import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";

import { clearStoredUser, readStoredUser, storeUser } from "../src/utils/session.js";

const createStorage = () => {
  const values = new Map();
  return {
    getItem: (key) => (values.has(key) ? values.get(key) : null),
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
};

beforeEach(() => {
  global.window = { localStorage: createStorage() };
});

after(() => {
  delete global.window;
});

test("membaca sesi dari kunci utama", () => {
  window.localStorage.setItem("user", JSON.stringify({ name: "Budi" }));
  assert.deepEqual(readStoredUser(), { name: "Budi" });
});

test("fallback ke kunci lama untuk sesi yang sudah ada", () => {
  window.localStorage.setItem(
    "user_session",
    JSON.stringify({ name: "Sari", role: "pelanggan" }),
  );
  assert.deepEqual(readStoredUser(), { name: "Sari", role: "pelanggan" });
});

test("data korup dibuang dan tidak membuat exception", () => {
  window.localStorage.setItem("user", "{tidak-valid");
  assert.equal(readStoredUser(), null);
  assert.equal(window.localStorage.getItem("user"), null);
});

test("storeUser menulis kunci utama dan menghapus kunci lama", () => {
  window.localStorage.setItem("user_session", JSON.stringify({ name: "Lama" }));
  storeUser({ name: "Baru" });
  assert.deepEqual(readStoredUser(), { name: "Baru" });
  assert.equal(window.localStorage.getItem("user_session"), null);
});

test("clearStoredUser menghapus kedua kunci", () => {
  storeUser({ name: "Budi" });
  window.localStorage.setItem("user_session", JSON.stringify({ name: "Budi" }));
  clearStoredUser();
  assert.equal(readStoredUser(), null);
  assert.equal(window.localStorage.getItem("user"), null);
  assert.equal(window.localStorage.getItem("user_session"), null);
});
