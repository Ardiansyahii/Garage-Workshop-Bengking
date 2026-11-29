import bcrypt from "bcryptjs";
import db from "../../shared/config/db.js";
import {
  sendWhatsAppNotification,
  normalizeWhatsAppNumber,
} from "../../shared/utils/fonnte.js";
import { signToken } from "../../shared/middlewares/auth.js";
import {
  hashPassword,
  generateOtp,
  validatePassword,
} from "../../shared/utils/helpers.js";

const otpStore = new Map();
const passwordResetStore = new Map();
const OTP_TTL_MS = 5 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;
const OTP_LOCKOUT_MS = 15 * 60 * 1000;

const getNormalizedWhatsapp = (value) => {
  if (!value) return null;
  const normalized = normalizeWhatsAppNumber(value);
  return normalized || null;
};

// ==========================================
// 1. FUNGSI REGISTER
// ==========================================
export const register = async (req, res, next) => {
  try {
    const { name, whatsapp, password } = req.body;
    const normalizedWhatsapp = getNormalizedWhatsapp(whatsapp);

    if (!name || !normalizedWhatsapp || !password) {
      return res.status(400).json({
        success: false,
        message: "Nama, Nomor WhatsApp, dan Password wajib diisi!",
      });
    }

    const passwordCheck = validatePassword(password);
    if (!passwordCheck.valid) {
      return res.status(400).json({
        success: false,
        message: passwordCheck.message,
      });
    }

    const [existingUsers] = await db.query(
      "SELECT id FROM users WHERE whatsapp = ? OR whatsapp = ?",
      [whatsapp, normalizedWhatsapp],
    );

    if (existingUsers.length > 0) {
      return res.status(400).json({
        success: false,
        message: "Nomor WhatsApp sudah terdaftar! Silakan gunakan nomor lain.",
      });
    }

    const otp = generateOtp();
    const hashedPassword = await hashPassword(password);

    otpStore.set(normalizedWhatsapp, {
      name,
      password: hashedPassword,
      otp,
      expiresAt: Date.now() + OTP_TTL_MS,
      attempts: 0,
      lockedUntil: null,
    });

    const sendResult = await sendWhatsAppNotification(
      normalizedWhatsapp,
      `Kode OTP Anda untuk verifikasi akun BengkelKu adalah *${otp}*.\n\nKode ini berlaku selama 5 menit.`,
    );

    if (!sendResult || !sendResult.success) {
      otpStore.delete(normalizedWhatsapp);
      return res.status(500).json({
        success: false,
        message:
          "Gagal mengirim OTP ke WhatsApp. Silakan coba lagi beberapa saat lagi.",
      });
    }

    return res.status(201).json({
      success: true,
      message: "Kode OTP berhasil dikirim ke WhatsApp Anda.",
      whatsapp: normalizedWhatsapp,
    });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// 2. FUNGSI VERIFY OTP
// ==========================================
export const verifyOtp = async (req, res, next) => {
  try {
    const { whatsapp, otp } = req.body;
    const normalizedWhatsapp = getNormalizedWhatsapp(whatsapp);

    if (!normalizedWhatsapp || !otp) {
      return res.status(400).json({
        success: false,
        message: "Nomor WhatsApp dan kode OTP wajib diisi!",
      });
    }

    const pendingData = otpStore.get(normalizedWhatsapp);

    if (!pendingData) {
      return res.status(400).json({
        success: false,
        message:
          "Kode OTP tidak valid atau sudah kedaluwarsa. Silakan register ulang.",
      });
    }

    if (pendingData.lockedUntil && Date.now() < pendingData.lockedUntil) {
      const remainingSec = Math.ceil(
        (pendingData.lockedUntil - Date.now()) / 1000,
      );
      return res.status(429).json({
        success: false,
        message: `Terlalu banyak percobaan gagal. Coba lagi dalam ${remainingSec} detik.`,
      });
    }

    if (Date.now() > pendingData.expiresAt) {
      otpStore.delete(normalizedWhatsapp);
      return res.status(400).json({
        success: false,
        message: "Kode OTP sudah kedaluwarsa. Silakan register ulang.",
      });
    }

    if (String(pendingData.otp) !== String(otp).trim()) {
      pendingData.attempts = (pendingData.attempts || 0) + 1;

      if (pendingData.attempts >= MAX_OTP_ATTEMPTS) {
        pendingData.lockedUntil = Date.now() + OTP_LOCKOUT_MS;
        pendingData.attempts = 0;
        otpStore.set(normalizedWhatsapp, pendingData);
        return res.status(429).json({
          success: false,
          message:
            "Terlalu banyak percobaan gagal. Akun dikunci selama 15 menit.",
        });
      }

      otpStore.set(normalizedWhatsapp, pendingData);
      return res.status(400).json({
        success: false,
        message: `Kode OTP yang Anda masukkan salah. Sisa percobaan: ${MAX_OTP_ATTEMPTS - pendingData.attempts}`,
      });
    }

    await db.query(
      "INSERT INTO users (name, whatsapp, password, role) VALUES (?, ?, ?, 'pelanggan')",
      [pendingData.name, normalizedWhatsapp, pendingData.password],
    );

    otpStore.delete(normalizedWhatsapp);

    return res.status(200).json({
      success: true,
      message: "Verifikasi berhasil! Akun Anda sudah aktif.",
    });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// 3. FUNGSI LOGIN — Set httpOnly cookie
// ==========================================
export const login = async (req, res, next) => {
  try {
    const { whatsapp, password } = req.body;
    const normalizedWhatsapp = getNormalizedWhatsapp(whatsapp);

    if (!normalizedWhatsapp || !password) {
      return res.status(400).json({
        success: false,
        message: "Nomor WhatsApp dan password wajib diisi!",
      });
    }

    const [users] = await db.query(
      "SELECT id, name, whatsapp, password, role, bengkel_id FROM users WHERE whatsapp IN (?, ?) ORDER BY (whatsapp = ?) DESC LIMIT 1",
      [normalizedWhatsapp, whatsapp.trim(), normalizedWhatsapp],
    );

    if (users.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Nomor WhatsApp atau password salah!",
      });
    }

    const user = users[0];

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(400).json({
        success: false,
        message: "Nomor WhatsApp atau password salah!",
      });
    }

    const token = signToken({
      id: user.id,
      role: user.role,
      bengkel_id: user.bengkel_id,
    });

    // Set httpOnly cookie — token tidak bisa diakses dari JavaScript
    res.cookie("auth_token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 24 * 60 * 60 * 1000, // 24 jam
      path: "/",
    });

    const response = {
      success: true,
      message: `Login berhasil sebagai ${user.role}!`,
      role: user.role,
      user: {
        id: user.id,
        name: user.name,
        whatsapp: user.whatsapp,
        role: user.role,
        bengkel_id: user.bengkel_id,
      },
    };
    if (req.get("X-Client-Platform") === "mobile") {
      response.token = token;
    }

    return res.status(200).json(response);
  } catch (error) {
    next(error);
  }
};

// ==========================================
// 4. FUNGSI LUPA & RESET PASSWORD
// ==========================================
export const requestPasswordResetOtp = async (req, res, next) => {
  try {
    const normalizedWhatsapp = getNormalizedWhatsapp(req.body.whatsapp);

    if (!normalizedWhatsapp) {
      return res.status(400).json({
        success: false,
        message: "Nomor WhatsApp wajib diisi dengan benar.",
      });
    }

    const [users] = await db.query(
      "SELECT id FROM users WHERE whatsapp = ? OR whatsapp = ?",
      [req.body.whatsapp, normalizedWhatsapp],
    );

    if (users.length === 0) {
      return res.status(200).json({
        success: true,
        message: "Jika nomor tersebut terdaftar, kode OTP akan dikirim ke WhatsApp.",
      });
    }

    const otp = generateOtp();
    passwordResetStore.set(normalizedWhatsapp, {
      otp,
      expiresAt: Date.now() + OTP_TTL_MS,
      attempts: 0,
      lockedUntil: null,
    });

    const sendResult = await sendWhatsAppNotification(
      normalizedWhatsapp,
      `Kode OTP untuk reset password BengkelKu adalah *${otp}*.\n\nKode ini berlaku selama 5 menit.`,
    );

    if (!sendResult?.success) {
      passwordResetStore.delete(normalizedWhatsapp);
      return res.status(500).json({
        success: false,
        message: "Gagal mengirim OTP ke WhatsApp. Silakan coba lagi.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Kode OTP reset password berhasil dikirim ke WhatsApp Anda.",
    });
  } catch (error) {
    next(error);
  }
};

export const resetPassword = async (req, res, next) => {
  try {
    const normalizedWhatsapp = getNormalizedWhatsapp(req.body.whatsapp);
    const { otp, password } = req.body;
    const pendingReset = passwordResetStore.get(normalizedWhatsapp);

    if (!normalizedWhatsapp || !otp || !password) {
      return res.status(400).json({
        success: false,
        message: "WhatsApp, OTP, dan password baru wajib diisi.",
      });
    }

    const passwordCheck = validatePassword(password);
    if (!passwordCheck.valid) {
      return res.status(400).json({
        success: false,
        message: passwordCheck.message,
      });
    }

    if (!pendingReset || Date.now() > pendingReset.expiresAt) {
      passwordResetStore.delete(normalizedWhatsapp);
      return res.status(400).json({
        success: false,
        message: "Kode OTP sudah kedaluwarsa. Silakan minta kode baru.",
      });
    }

    if (pendingReset.lockedUntil && Date.now() < pendingReset.lockedUntil) {
      return res.status(429).json({
        success: false,
        message: "Terlalu banyak percobaan gagal. Minta kode OTP baru setelah 15 menit.",
      });
    }

    if (String(pendingReset.otp) !== String(otp).trim()) {
      pendingReset.attempts = (pendingReset.attempts || 0) + 1;
      if (pendingReset.attempts >= MAX_OTP_ATTEMPTS) {
        pendingReset.attempts = 0;
        pendingReset.lockedUntil = Date.now() + OTP_LOCKOUT_MS;
      }
      passwordResetStore.set(normalizedWhatsapp, pendingReset);
      return res.status(400).json({
        success: false,
        message: pendingReset.lockedUntil
          ? "Terlalu banyak percobaan gagal. Coba lagi dalam 15 menit."
          : `Kode OTP salah. Sisa percobaan: ${MAX_OTP_ATTEMPTS - pendingReset.attempts}`,
      });
    }

    const hashedPassword = await hashPassword(password);
    await db.query(
      "UPDATE users SET password = ? WHERE whatsapp = ? OR whatsapp = ?",
      [hashedPassword, req.body.whatsapp, normalizedWhatsapp],
    );

    passwordResetStore.delete(normalizedWhatsapp);
    return res.status(200).json({
      success: true,
      message: "Password berhasil diubah. Silakan login kembali.",
    });
  } catch (error) {
    next(error);
  }
};
