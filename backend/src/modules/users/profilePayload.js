import { hashPassword } from "../../shared/utils/helpers.js";

const BCRYPT_HASH_PATTERN = /^\$2[aby]\$\d{2}\$/;

const isBcryptHash = (value) =>
  typeof value === "string" && BCRYPT_HASH_PATTERN.test(value);

/**
 * Payload OTP untuk perubahan profil. Baris otp_codes bersifat persisten,
 * jadi password harus selalu disimpan sebagai hash, bukan plaintext.
 */
const buildProfileUpdatePayload = async ({ name, password }) => ({
  name: name?.trim() || null,
  password: password ? await hashPassword(password) : null,
});

/**
 * Password pada payload OTP lama (sebelum perbaikan) masih plaintext.
 * Deteksi hash bcrypt agar rollout tidak menyimpan plaintext sebagai password user.
 */
const resolveStoredPassword = async (stored) => {
  if (!stored) return null;
  return isBcryptHash(stored) ? stored : hashPassword(stored);
};

export { buildProfileUpdatePayload, resolveStoredPassword, isBcryptHash };
