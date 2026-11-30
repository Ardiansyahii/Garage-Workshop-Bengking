import test, { mock } from "node:test";
import assert from "node:assert/strict";

process.env.JWT_SECRET ||= "dummy-jwt-secret-for-tests-only";

let usersRows = [];

const fakeDb = {
  async query(sql) {
    if (sql.includes("SELECT id FROM users")) return [usersRows, []];
    if (sql.includes("TIMESTAMPDIFF")) return [[], []];
    return [[{ affectedRows: 1 }], []];
  },
};

mock.module("../src/shared/config/db.js", {
  exports: { default: fakeDb },
});

mock.module("../src/shared/utils/fonnte.js", {
  exports: {
    normalizeWhatsAppNumber: (value) =>
      value ? "6281234567890" : null,
    sendWhatsAppNotification: async () => ({ success: true }),
  },
});

const { requestPasswordResetOtp } = await import(
  "../src/modules/auth/auth.controller.js"
);

const createResponse = () => {
  const res = { statusCode: null, body: null };
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (payload) => {
    res.body = payload;
    return res;
  };
  return res;
};

const requestReset = async () => {
  const res = createResponse();
  await requestPasswordResetOtp(
    { body: { whatsapp: "081234567890" } },
    res,
    () => {},
  );
  return res;
};

test("reset password memakai pesan generik untuk nomor tidak terdaftar", async () => {
  usersRows = [];

  const res = await requestReset();

  assert.equal(res.statusCode, 200);
  assert.equal(
    res.body.message,
    "Jika nomor tersebut terdaftar, kode OTP akan dikirim ke WhatsApp Anda.",
  );
});

test("pesan sukses identik untuk nomor terdaftar dan tidak terdaftar", async () => {
  usersRows = [];
  const forUnknown = await requestReset();

  usersRows = [{ id: 1 }];
  const forRegistered = await requestReset();

  assert.equal(forUnknown.statusCode, 200);
  assert.equal(forRegistered.statusCode, 200);
  assert.equal(forRegistered.body.success, true);
  assert.equal(forRegistered.body.message, forUnknown.body.message);
});
