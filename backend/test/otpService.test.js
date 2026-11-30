import test from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import {
  issueOtp,
  consumeOtp,
  MAX_OTP_ATTEMPTS,
  OTP_LOCKOUT_SECONDS,
} from "../src/shared/services/otpService.js";

const TARGET = "6281234567890";

const createConnection = ({
  latestElapsed = 999,
  record = null,
  lockRetryAfter = null,
  state = { is_locked: 0, retry_after: null, is_expired: 0 },
} = {}) => {
  const calls = [];

  return {
    calls,
    async query(sql, params = []) {
      calls.push({ sql, params });

      if (sql.includes("is_locked")) {
        return [[{ ...state }], []];
      }
      if (sql.includes("TIMESTAMPDIFF(SECOND, NOW(), locked_until)")) {
        return lockRetryAfter === null
          ? [[], []]
          : [[{ retry_after: lockRetryAfter }], []];
      }
      if (sql.includes("TIMESTAMPDIFF(SECOND, created_at, NOW())")) {
        return [[{ elapsed: latestElapsed }], []];
      }
      if (sql.includes("FOR UPDATE")) {
        return record ? [[{ ...record }], []] : [[], []];
      }
      return [[{ affectedRows: 1 }], []];
    },
  };
};

test("issueOtp menyimpan hash OTP, bukan OTP plaintext", async () => {
  const connection = createConnection();

  const result = await issueOtp({
    target: TARGET,
    purpose: "register",
    payload: { name: "Nama", password: "hash-password" },
    connection,
  });

  assert.equal(result.status, "issued");
  assert.match(result.otp, /^\d{6}$/);

  const insert = connection.calls.find((call) =>
    call.sql.includes("INSERT INTO otp_codes"),
  );
  assert.ok(insert);
  assert.equal(insert.params[0], TARGET);
  assert.equal(insert.params[1], "register");
  assert.notEqual(insert.params[2], result.otp);
  assert.equal(insert.params[3], "Nama");
  assert.equal(insert.params[4], "hash-password");
});

test("issueOtp menolak permintaan baru terlalu cepat", async () => {
  const connection = createConnection({ latestElapsed: 10 });

  const result = await issueOtp({
    target: TARGET,
    purpose: "reset_password",
    connection,
  });

  assert.equal(result.status, "too_soon");
  assert.equal(result.retryAfterSec, 50);
  assert.equal(
    connection.calls.some((call) => call.sql.includes("INSERT INTO otp_codes")),
    false,
  );
});

test("issueOtp menolak permintaan saat lockout masih aktif", async () => {
  const connection = createConnection({ lockRetryAfter: 300 });

  const result = await issueOtp({
    target: TARGET,
    purpose: "profile_update",
    connection,
  });

  assert.equal(result.status, "locked");
  assert.equal(result.retryAfterSec, 300);
  assert.equal(
    connection.calls.some((call) => call.sql.includes("INSERT INTO otp_codes")),
    false,
  );
});

test("issueOtp membersihkan OTP lama yang sudah tidak berlaku", async () => {
  const connection = createConnection();

  const result = await issueOtp({
    target: TARGET,
    purpose: "register",
    connection,
  });

  assert.equal(result.status, "issued");
  assert.equal(
    connection.calls.some((call) =>
      call.sql.includes("DELETE FROM otp_codes") &&
      call.sql.includes("DATE_SUB(NOW(), INTERVAL 1 DAY)"),
    ),
    true,
  );
});

test("consumeOtp menerima OTP benar dan menandai consumed_at", async () => {
  const code = "123456";
  const connection = createConnection({
    record: {
      id: 1,
      attempts: 0,
      code_hash: await bcrypt.hash(code, 4),
      payload_name: "Nama",
      payload_password: "hash-password",
      user_id: null,
    },
  });

  const result = await consumeOtp({
    target: TARGET,
    purpose: "register",
    otp: code,
    connection,
  });

  assert.equal(result.status, "valid");
  assert.equal(result.record.payload_name, "Nama");
  assert.equal(
    connection.calls.some((call) =>
      call.sql.includes("UPDATE otp_codes SET consumed_at"),
    ),
    true,
  );
});

test("consumeOtp menghitung sisa percobaan untuk OTP salah", async () => {
  const connection = createConnection({
    record: {
      id: 2,
      attempts: 1,
      code_hash: await bcrypt.hash("111111", 4),
      payload_name: null,
      payload_password: null,
      user_id: null,
    },
  });

  const result = await consumeOtp({
    target: TARGET,
    purpose: "profile_update",
    otp: "222222",
    connection,
  });

  assert.equal(result.status, "invalid");
  assert.equal(result.remaining, MAX_OTP_ATTEMPTS - 2);
});

test("consumeOtp mengunci percobaan setelah batas tercapai", async () => {
  const connection = createConnection({
    record: {
      id: 3,
      attempts: MAX_OTP_ATTEMPTS - 1,
      code_hash: await bcrypt.hash("111111", 4),
      payload_name: null,
      payload_password: null,
      user_id: null,
    },
  });

  const result = await consumeOtp({
    target: TARGET,
    purpose: "reset_password",
    otp: "999999",
    connection,
  });

  assert.equal(result.status, "locked");
  assert.equal(result.retryAfterSec, OTP_LOCKOUT_SECONDS);
});

test("consumeOtp menolak percobaan saat lockout masih aktif", async () => {
  const connection = createConnection({
    record: {
      id: 4,
      attempts: 0,
      code_hash: await bcrypt.hash("111111", 4),
      payload_name: null,
      payload_password: null,
      user_id: null,
    },
    state: { is_locked: 1, retry_after: 120, is_expired: 0 },
  });

  const result = await consumeOtp({
    target: TARGET,
    purpose: "reset_password",
    otp: "111111",
    connection,
  });

  assert.equal(result.status, "locked");
  assert.equal(result.retryAfterSec, 120);
});

test("consumeOtp menolak OTP milik user lain", async () => {
  const connection = createConnection({
    record: {
      id: 5,
      attempts: 0,
      code_hash: await bcrypt.hash("123456", 4),
      payload_name: null,
      payload_password: null,
      user_id: 7,
    },
  });

  const result = await consumeOtp({
    target: TARGET,
    purpose: "profile_update",
    otp: "123456",
    userId: 8,
    connection,
  });

  assert.equal(result.status, "missing");
  assert.equal(
    connection.calls.some((call) =>
      call.sql.includes("UPDATE otp_codes SET consumed_at"),
    ),
    false,
  );
});
