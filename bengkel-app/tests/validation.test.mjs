import assert from "node:assert/strict";
import { test } from "node:test";

import { validatePasswordPolicy } from "../src/utils/validation.js";

test("password kosong ditolak", () => {
  assert.equal(validatePasswordPolicy(""), "Password wajib diisi!");
  assert.equal(validatePasswordPolicy(null), "Password wajib diisi!");
});

test("password kurang dari 8 karakter ditolak", () => {
  assert.equal(
    validatePasswordPolicy("Aa1aaaa"),
    "Password minimal 8 karakter!",
  );
});

test("password tanpa huruf besar ditolak", () => {
  assert.equal(
    validatePasswordPolicy("aa1aaaaa"),
    "Password harus mengandung minimal 1 huruf besar!",
  );
});

test("password tanpa huruf kecil ditolak", () => {
  assert.equal(
    validatePasswordPolicy("AA1AAAAA"),
    "Password harus mengandung minimal 1 huruf kecil!",
  );
});

test("password tanpa angka ditolak", () => {
  assert.equal(
    validatePasswordPolicy("Aaaaaaaa"),
    "Password harus mengandung minimal 1 angka!",
  );
});

test("password yang memenuhi kebijakan diterima", () => {
  assert.equal(validatePasswordPolicy("Bengkel1"), null);
  assert.equal(validatePasswordPolicy("Aa1aaaaaa"), null);
});
