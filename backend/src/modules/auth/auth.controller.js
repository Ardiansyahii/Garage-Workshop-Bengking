import bcrypt from "bcryptjs";
import db from "../../shared/config/db.js";
import {
  sendWhatsAppNotification,
  normalizeWhatsAppNumber,
} from "../../shared/utils/fonnte.js";
import { signToken } from "../../shared/middlewares/auth.js";
import { hashPassword, validatePassword } from "../../shared/utils/helpers.js";
import {
  issueOtp,
  revokeOtp,
  consumeOtp,
  buildOtpFailure,
} from "../../shared/services/otpService.js";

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

    const hashedPassword = await hashPassword(password);
    const issued = await issueOtp({
      target: normalizedWhatsapp,
      purpose: "register",
      payload: { name, password: hashedPassword },
    });

    if (issued.status !== "issued") {
      const failure = buildOtpFailure(issued);
      return res.status(failure.statusCode).json({
        success: false,
        message: failure.message,
      });
    }

    const sendResult = await sendWhatsAppNotification(
      normalizedWhatsapp,
      `Kode OTP Anda untuk verifikasi akun BengkelKu adalah *${issued.otp}*.\n\nKode ini berlaku selama 5 menit.`,
    );

    if (!sendResult || !sendResult.success) {
      await revokeOtp({ target: normalizedWhatsapp, purpose: "register" });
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
  const connection = await db.getConnection();
  let transactionStarted = false;

  try {
    const { whatsapp, otp } = req.body;
    const normalizedWhatsapp = getNormalizedWhatsapp(whatsapp);

    if (!normalizedWhatsapp || !otp) {
      return res.status(400).json({
        success: false,
        message: "Nomor WhatsApp dan kode OTP wajib diisi!",
      });
    }

    await connection.beginTransaction();
    transactionStarted = true;

    const result = await consumeOtp({
      target: normalizedWhatsapp,
      purpose: "register",
      otp,
      connection,
    });

    if (result.status !== "valid") {
      // consumeOtp menulis attempts/locked_until di transaksi ini. Commit agar
      // percobaan gagal tetap terhitung walaupun verifikasi tidak berhasil.
      await connection.commit();
      transactionStarted = false;
      const failure = buildOtpFailure(result, {
        missing:
          "Kode OTP tidak valid atau sudah kedaluwarsa. Silakan register ulang.",
        expired: "Kode OTP sudah kedaluwarsa. Silakan register ulang.",
      });
      return res.status(failure.statusCode).json({
        success: false,
        message: failure.message,
      });
    }

    await connection.query(
      "INSERT INTO users (name, whatsapp, password, role) VALUES (?, ?, ?, 'pelanggan')",
      [
        result.record.payload_name,
        normalizedWhatsapp,
        result.record.payload_password,
      ],
    );

    await connection.commit();
    transactionStarted = false;

    return res.status(200).json({
      success: true,
      message: "Verifikasi berhasil! Akun Anda sudah aktif.",
    });
  } catch (error) {
    if (transactionStarted) await connection.rollback();
    if (error && error.code === "ER_DUP_ENTRY") {
      return res.status(400).json({
        success: false,
        message: "Nomor WhatsApp sudah terdaftar! Silakan login.",
      });
    }
    next(error);
  } finally {
    connection.release();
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
        message:
          "Jika nomor tersebut terdaftar, kode OTP akan dikirim ke WhatsApp Anda.",
      });
    }

    const issued = await issueOtp({
      target: normalizedWhatsapp,
      purpose: "reset_password",
    });

    if (issued.status !== "issued") {
      const failure = buildOtpFailure(issued);
      return res.status(failure.statusCode).json({
        success: false,
        message: failure.message,
      });
    }

    const sendResult = await sendWhatsAppNotification(
      normalizedWhatsapp,
      `Kode OTP untuk reset password BengkelKu adalah *${issued.otp}*.\n\nKode ini berlaku selama 5 menit.`,
    );

    if (!sendResult?.success) {
      await revokeOtp({
        target: normalizedWhatsapp,
        purpose: "reset_password",
      });
      return res.status(500).json({
        success: false,
        message: "Gagal mengirim OTP ke WhatsApp. Silakan coba lagi.",
      });
    }

    return res.status(200).json({
      success: true,
      message:
        "Jika nomor tersebut terdaftar, kode OTP akan dikirim ke WhatsApp Anda.",
    });
  } catch (error) {
    next(error);
  }
};

export const resetPassword = async (req, res, next) => {
  const connection = await db.getConnection();
  let transactionStarted = false;

  try {
    const normalizedWhatsapp = getNormalizedWhatsapp(req.body.whatsapp);
    const { otp, password } = req.body;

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

    await connection.beginTransaction();
    transactionStarted = true;

    const result = await consumeOtp({
      target: normalizedWhatsapp,
      purpose: "reset_password",
      otp,
      connection,
    });

    if (result.status !== "valid") {
      // Counter percobaan harus dipertahankan walau reset password gagal.
      await connection.commit();
      transactionStarted = false;
      const failure = buildOtpFailure(result, {
        expired: "Kode OTP sudah kedaluwarsa. Silakan minta kode baru.",
      });
      return res.status(failure.statusCode).json({
        success: false,
        message: failure.message,
      });
    }

    const hashedPassword = await hashPassword(password);
    await connection.query(
      "UPDATE users SET password = ? WHERE whatsapp = ? OR whatsapp = ?",
      [hashedPassword, req.body.whatsapp, normalizedWhatsapp],
    );

    await connection.commit();
    transactionStarted = false;

    return res.status(200).json({
      success: true,
      message: "Password berhasil diubah. Silakan login kembali.",
    });
  } catch (error) {
    if (transactionStarted) await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};
