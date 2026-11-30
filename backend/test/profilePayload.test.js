import test from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import {
  buildProfileUpdatePayload,
  resolveStoredPassword,
  isBcryptHash,
} from "../src/modules/users/profilePayload.js";

test("payload perubahan profil menyimpan hash password, bukan plaintext", async () => {
  const payload = await buildProfileUpdatePayload({
    name: "  Budi  ",
    password: "Rahasia123",
  });

  assert.equal(payload.name, "Budi");
  assert.notEqual(payload.password, "Rahasia123");
  assert.equal(isBcryptHash(payload.password), true);
  assert.equal(await bcrypt.compare("Rahasia123", payload.password), true);
});

test("payload perubahan nama saja tidak membuat hash password", async () => {
  const payload = await buildProfileUpdatePayload({
    name: "Budi",
    password: null,
  });

  assert.equal(payload.name, "Budi");
  assert.equal(payload.password, null);
});

test("password yang sudah berupa hash tidak di-hash ulang", async () => {
  const stored = await bcrypt.hash("Rahasia123", 4);

  const resolved = await resolveStoredPassword(stored);

  assert.equal(resolved, stored);
  assert.equal(await bcrypt.compare("Rahasia123", resolved), true);
});

test("payload plaintext lama di-hash agar tidak tersimpan mentah", async () => {
  const resolved = await resolveStoredPassword("Rahasia123");

  assert.notEqual(resolved, "Rahasia123");
  assert.equal(await bcrypt.compare("Rahasia123", resolved), true);
});

test("resolveStoredPassword mengembalikan null untuk payload kosong", async () => {
  assert.equal(await resolveStoredPassword(null), null);
  assert.equal(await resolveStoredPassword(""), null);
});
