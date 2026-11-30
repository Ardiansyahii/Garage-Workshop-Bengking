import test, { beforeEach, mock } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";

process.env.JWT_SECRET ||= "dummy-jwt-secret-for-tests-only";

const connection = {
  calls: [],
  async beginTransaction() {
    this.calls.push("begin");
  },
  async commit() {
    this.calls.push("commit");
  },
  async rollback() {
    this.calls.push("rollback");
  },
  async release() {},
  async query(sql, params = []) {
    this.calls.push({ sql, params });

    if (sql.includes("FROM users") && sql.includes("FOR UPDATE")) {
      return [[{ whatsapp: "081234567890" }], []];
    }
    if (sql.includes("FROM otp_codes") && sql.includes("FOR UPDATE")) {
      return [
        [
          {
            id: 1,
            attempts: 0,
            code_hash: await bcrypt.hash("111111", 4),
            payload_name: "Budi",
            payload_password: null,
            user_id: 1,
          },
        ],
        [],
      ];
    }
    if (sql.includes("is_locked")) {
      return [[{ is_locked: 0, retry_after: null, is_expired: 0 }], []];
    }
    return [[{ affectedRows: 1 }], []];
  },
};

const fakeDb = {
  getConnection: async () => connection,
  query: async () => [[], []],
};

mock.module("../src/shared/config/db.js", {
  exports: { default: fakeDb },
});

const { verifyOtp, resetPassword } = await import(
  "../src/modules/auth/auth.controller.js"
);
const { updateProfile } = await import(
  "../src/modules/users/users.controller.js"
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

const assertAttemptsPersisted = (calls) => {
  assert.equal(calls.includes("rollback"), false);
  assert.equal(calls.includes("commit"), true);
  assert.equal(
    calls.some(
      (call) =>
        typeof call === "object" && call.sql.includes("SET attempts = ?"),
    ),
    true,
  );
};

beforeEach(() => {
  connection.calls = [];
});

test("verifyOtp menyimpan counter saat OTP register salah", async () => {
  const res = createResponse();

  await verifyOtp(
    { body: { whatsapp: "081234567890", otp: "999999" } },
    res,
    () => {},
  );

  assert.equal(res.statusCode, 400);
  assertAttemptsPersisted(connection.calls);
});

test("resetPassword menyimpan counter saat OTP reset salah", async () => {
  const res = createResponse();

  await resetPassword(
    {
      body: {
        whatsapp: "081234567890",
        otp: "999999",
        password: "Rahasia123",
      },
    },
    res,
    () => {},
  );

  assert.equal(res.statusCode, 400);
  assertAttemptsPersisted(connection.calls);
});

test("updateProfile menyimpan counter saat OTP profil salah", async () => {
  const res = createResponse();

  await updateProfile(
    { body: { otp: "999999" }, user: { id: 1 } },
    res,
    () => {},
  );

  assert.equal(res.statusCode, 400);
  assertAttemptsPersisted(connection.calls);
});
