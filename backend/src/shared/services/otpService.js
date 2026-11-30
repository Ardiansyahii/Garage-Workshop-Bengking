import bcrypt from "bcryptjs";
import db from "../config/db.js";
import { BCRYPT_SALT_ROUNDS, generateOtp } from "../utils/helpers.js";

const OTP_TTL_SECONDS = 5 * 60;
const OTP_RESEND_COOLDOWN_SECONDS = 60;
const MAX_OTP_ATTEMPTS = 5;
const OTP_LOCKOUT_SECONDS = 15 * 60;

const issueOtp = async ({
  target,
  purpose,
  payload = {},
  userId = null,
  connection = db,
}) => {
  const [lockRows] = await connection.query(
    `SELECT TIMESTAMPDIFF(SECOND, NOW(), locked_until) AS retry_after
     FROM otp_codes
     WHERE target = ? AND purpose = ?
       AND locked_until IS NOT NULL AND locked_until > NOW()
     ORDER BY id DESC
     LIMIT 1`,
    [target, purpose],
  );

  if (lockRows.length > 0) {
    return {
      status: "locked",
      retryAfterSec: Math.max(1, Number(lockRows[0].retry_after) || 0),
    };
  }

  const [latestRows] = await connection.query(
    `SELECT TIMESTAMPDIFF(SECOND, created_at, NOW()) AS elapsed
     FROM otp_codes
     WHERE target = ? AND purpose = ?
       AND consumed_at IS NULL AND expires_at > NOW()
     ORDER BY id DESC
     LIMIT 1`,
    [target, purpose],
  );

  if (latestRows.length > 0) {
    const elapsed = Number(latestRows[0].elapsed);
    if (Number.isFinite(elapsed) && elapsed < OTP_RESEND_COOLDOWN_SECONDS) {
      return {
        status: "too_soon",
        retryAfterSec: OTP_RESEND_COOLDOWN_SECONDS - elapsed,
      };
    }
  }

  await connection.query(
    `DELETE FROM otp_codes
     WHERE target = ? AND purpose = ?
       AND (consumed_at IS NOT NULL OR expires_at < NOW())
       AND created_at < DATE_SUB(NOW(), INTERVAL 1 DAY)`,
    [target, purpose],
  );

  await connection.query(
    `UPDATE otp_codes
     SET consumed_at = NOW()
     WHERE target = ? AND purpose = ? AND consumed_at IS NULL`,
    [target, purpose],
  );

  const otp = generateOtp();
  const codeHash = await bcrypt.hash(otp, BCRYPT_SALT_ROUNDS);

  await connection.query(
    `INSERT INTO otp_codes
       (target, purpose, code_hash, payload_name, payload_password, user_id, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL ? SECOND))`,
    [
      target,
      purpose,
      codeHash,
      payload.name || null,
      payload.password || null,
      userId,
      OTP_TTL_SECONDS,
    ],
  );

  return { status: "issued", otp };
};

const revokeOtp = async ({ target, purpose, connection = db }) => {
  await connection.query(
    `UPDATE otp_codes
     SET consumed_at = NOW()
     WHERE target = ? AND purpose = ? AND consumed_at IS NULL`,
    [target, purpose],
  );
};

const consumeOtp = async ({
  target,
  purpose,
  otp,
  userId = null,
  connection = db,
}) => {
  const [rows] = await connection.query(
    `SELECT id, attempts, code_hash, payload_name, payload_password, user_id
     FROM otp_codes
     WHERE target = ? AND purpose = ? AND consumed_at IS NULL
     ORDER BY id DESC
     LIMIT 1
     FOR UPDATE`,
    [target, purpose],
  );

  const record = rows[0];
  if (!record) {
    return { status: "missing" };
  }

  if (
    userId !== null &&
    record.user_id !== null &&
    Number(record.user_id) !== Number(userId)
  ) {
    return { status: "missing" };
  }

  const [stateRows] = await connection.query(
    `SELECT
       (locked_until IS NOT NULL AND locked_until > NOW()) AS is_locked,
       TIMESTAMPDIFF(SECOND, NOW(), locked_until) AS retry_after,
       (expires_at <= NOW()) AS is_expired
     FROM otp_codes
     WHERE id = ?`,
    [record.id],
  );
  const state = stateRows[0];

  if (Number(state.is_locked) === 1) {
    return {
      status: "locked",
      retryAfterSec: Math.max(1, Number(state.retry_after) || 0),
    };
  }

  if (Number(state.is_expired) === 1) {
    await connection.query(
      "UPDATE otp_codes SET consumed_at = NOW() WHERE id = ?",
      [record.id],
    );
    return { status: "expired" };
  }

  const isMatch = await bcrypt.compare(
    String(otp ?? "").trim(),
    record.code_hash,
  );

  if (!isMatch) {
    const attempts = Number(record.attempts || 0) + 1;

    if (attempts >= MAX_OTP_ATTEMPTS) {
      await connection.query(
        `UPDATE otp_codes
         SET attempts = 0, locked_until = DATE_ADD(NOW(), INTERVAL ? SECOND)
         WHERE id = ?`,
        [OTP_LOCKOUT_SECONDS, record.id],
      );
      return { status: "locked", retryAfterSec: OTP_LOCKOUT_SECONDS };
    }

    await connection.query(
      "UPDATE otp_codes SET attempts = ? WHERE id = ?",
      [attempts, record.id],
    );
    return { status: "invalid", remaining: MAX_OTP_ATTEMPTS - attempts };
  }

  await connection.query(
    "UPDATE otp_codes SET consumed_at = NOW() WHERE id = ?",
    [record.id],
  );

  return { status: "valid", record };
};

const buildOtpFailure = (result, custom = {}) => {
  switch (result.status) {
    case "too_soon":
      return {
        statusCode: 429,
        message: `Silakan tunggu ${result.retryAfterSec} detik sebelum meminta kode OTP baru.`,
      };
    case "locked":
      return {
        statusCode: 429,
        message: `Terlalu banyak percobaan gagal. Coba lagi dalam ${result.retryAfterSec} detik.`,
      };
    case "expired":
      return {
        statusCode: 400,
        message: custom.expired || "Kode OTP sudah kedaluwarsa. Silakan minta kode baru.",
      };
    case "invalid":
      return {
        statusCode: 400,
        message: `Kode OTP salah. Sisa percobaan: ${result.remaining}.`,
      };
    default:
      return {
        statusCode: 400,
        message: custom.missing || "Kode OTP tidak valid atau sudah kedaluwarsa.",
      };
  }
};

export {
  issueOtp,
  revokeOtp,
  consumeOtp,
  buildOtpFailure,
  OTP_TTL_SECONDS,
  OTP_RESEND_COOLDOWN_SECONDS,
  MAX_OTP_ATTEMPTS,
  OTP_LOCKOUT_SECONDS,
};
