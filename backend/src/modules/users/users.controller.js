import bcrypt from "bcryptjs";
import db from "../../shared/config/db.js";
import { hashPassword, validatePassword } from "../../shared/utils/helpers.js";
import {
  normalizeWhatsAppNumber,
  sendWhatsAppNotification,
} from "../../shared/utils/fonnte.js";
import {
  issueOtp,
  revokeOtp,
  consumeOtp,
  buildOtpFailure,
} from "../../shared/services/otpService.js";
import {
  buildProfileUpdatePayload,
  resolveStoredPassword,
} from "./profilePayload.js";

// ==========================================
// 1. GET: Ambil Semua Data Pelanggan (dengan Pagination)
// ==========================================
export const getAllUsers = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, search } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const offset = (pageNum - 1) * limitNum;

    let countQuery =
      "SELECT COUNT(*) as total FROM users WHERE role = 'pelanggan' AND 1=1";
    let query =
      "SELECT id, name, whatsapp, created_at FROM users WHERE role = 'pelanggan' AND 1=1";
    let params = [];
    let countParams = [];

    if (req.user.role === "admin_bengkel") {
      const branchScope =
        " AND EXISTS (SELECT 1 FROM bookings b WHERE b.user_id = users.id AND b.bengkel_id = ?)";
      countQuery += branchScope;
      query += branchScope;
      params.push(req.user.bengkel_id);
      countParams.push(req.user.bengkel_id);
    }

    if (search) {
      query += " AND (name LIKE ? OR whatsapp LIKE ?)";
      countQuery += " AND (name LIKE ? OR whatsapp LIKE ?)";
      params.push(`%${search}%`, `%${search}%`);
      countParams.push(`%${search}%`, `%${search}%`);
    }

    const [countResult] = await db.query(countQuery, countParams);
    const total = countResult[0].total;

    query += " ORDER BY created_at DESC LIMIT ? OFFSET ?";
    params.push(limitNum, offset);

    const [users] = await db.query(query, params);

    return res.status(200).json({
      success: true,
      data: users,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// 2. POST: Tambah Pelanggan Baru (Dari Web)
// ==========================================
export const createUser = async (req, res, next) => {
  try {
    const { name, whatsapp, password } = req.body;
    const normalizedWhatsapp = normalizeWhatsAppNumber(whatsapp);

    if (!name || !normalizedWhatsapp || !password) {
      return res.status(400).json({
        success: false,
        message: "Nama, WhatsApp, dan Password wajib diisi!",
      });
    }

    const passwordCheck = validatePassword(password);
    if (!passwordCheck.valid) {
      return res.status(400).json({
        success: false,
        message: passwordCheck.message,
      });
    }

    const [existing] = await db.query(
      "SELECT id FROM users WHERE whatsapp IN (?, ?)",
      [whatsapp.trim(), normalizedWhatsapp],
    );
    if (existing.length > 0) {
      return res.status(400).json({
        success: false,
        message: "Nomor WhatsApp sudah terdaftar!",
      });
    }

    const hashedPassword = await hashPassword(password);

    await db.query(
      "INSERT INTO users (name, whatsapp, password, role) VALUES (?, ?, ?, 'pelanggan')",
      [name, normalizedWhatsapp, hashedPassword],
    );

    return res.status(201).json({
      success: true,
      message: "Pelanggan berhasil ditambahkan!",
    });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// 3. DELETE: Hapus Pelanggan
// ==========================================
export const deleteUser = async (req, res, next) => {
  const connection = await db.getConnection();
  let transactionStarted = false;
  try {
    const { id } = req.params;

    await connection.beginTransaction();
    transactionStarted = true;
    const [existing] = await connection.query(
      "SELECT id FROM users WHERE id = ? AND role = 'pelanggan' FOR UPDATE",
      [id],
    );
    if (existing.length === 0) {
      await connection.rollback();
      transactionStarted = false;
      return res.status(404).json({
        success: false,
        message: "Pelanggan tidak ditemukan!",
      });
    }

    const [existingBookings] = await connection.query(
      "SELECT id FROM bookings WHERE user_id = ? LIMIT 1 FOR UPDATE",
      [id],
    );
    if (existingBookings.length > 0) {
      await connection.rollback();
      transactionStarted = false;
      return res.status(409).json({
        success: false,
        message: "Pelanggan memiliki riwayat booking dan tidak dapat dihapus.",
      });
    }

    await connection.query(
      "DELETE FROM users WHERE id = ? AND role = 'pelanggan'",
      [id],
    );
    await connection.commit();
    transactionStarted = false;

    return res.status(200).json({
      success: true,
      message: "Pelanggan berhasil dihapus!",
    });
  } catch (error) {
    if (transactionStarted) await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};

// ==========================================
// 4. GET /api/users/profile
// Ambil data user yang SEDANG LOGIN (dari req.user.id hasil verifyToken)
// ==========================================
export const getProfile = async (req, res, next) => {
  try {
    const userId = req.user.id;

    const [users] = await db.query(
      "SELECT id, name, whatsapp, role, bengkel_id FROM users WHERE id = ?",
      [userId],
    );

    if (users.length === 0) {
      return res.status(404).json({ success: false, message: "User tidak ditemukan" });
    }

    return res.status(200).json({ success: true, user: users[0] });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// 5. POST /api/users/profile/request-update-otp
// ==========================================
export const requestProfileUpdateOtp = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { name, password } = req.body;

    if ((!name || !name.trim()) && !password) {
      return res.status(400).json({
        success: false,
        message: "Username atau password baru wajib diisi",
      });
    }

    if (password) {
      const passwordCheck = validatePassword(password);
      if (!passwordCheck.valid) {
        return res.status(400).json({
          success: false,
          message: passwordCheck.message,
        });
      }
    }

    const [users] = await db.query(
      "SELECT whatsapp FROM users WHERE id = ?",
      [userId],
    );
    if (users.length === 0) {
      return res.status(404).json({ success: false, message: "User tidak ditemukan" });
    }

    const target = normalizeWhatsAppNumber(users[0].whatsapp);
    const issued = await issueOtp({
      target,
      purpose: "profile_update",
      userId,
      payload: await buildProfileUpdatePayload({ name, password }),
    });

    if (issued.status !== "issued") {
      const failure = buildOtpFailure(issued);
      return res.status(failure.statusCode).json({
        success: false,
        message: failure.message,
      });
    }

    const sendResult = await sendWhatsAppNotification(
      target,
      `Kode OTP perubahan profil BengkelKu adalah *${issued.otp}*.\n\nKode ini berlaku selama 5 menit.`,
    );

    if (!sendResult?.success) {
      await revokeOtp({ target, purpose: "profile_update" });
      return res.status(500).json({
        success: false,
        message: "Gagal mengirim OTP ke WhatsApp. Silakan coba lagi.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Kode OTP berhasil dikirim ke WhatsApp Anda.",
    });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// 6. PUT /api/users/profile
// Simpan username dan/atau password setelah OTP benar.
// ==========================================
export const updateProfile = async (req, res, next) => {
  const connection = await db.getConnection();
  let transactionStarted = false;

  try {
    const userId = req.user.id;
    const { otp } = req.body;

    if (!otp) {
      return res.status(400).json({
        success: false,
        message: "Kode OTP wajib diisi. Silakan minta kode OTP terlebih dahulu.",
      });
    }

    await connection.beginTransaction();
    transactionStarted = true;

    const [users] = await connection.query(
      "SELECT whatsapp FROM users WHERE id = ? FOR UPDATE",
      [userId],
    );
    if (users.length === 0) {
      await connection.rollback();
      transactionStarted = false;
      return res.status(404).json({ success: false, message: "User tidak ditemukan" });
    }

    const result = await consumeOtp({
      target: normalizeWhatsAppNumber(users[0].whatsapp),
      purpose: "profile_update",
      otp,
      userId,
      connection,
    });

    if (result.status !== "valid") {
      // Counter percobaan dan consumed_at harus tersimpan walau update gagal.
      await connection.commit();
      transactionStarted = false;
      const failure = buildOtpFailure(result);
      return res.status(failure.statusCode).json({
        success: false,
        message: failure.message,
      });
    }

    const fields = [];
    const values = [];
    if (result.record.payload_name) {
      fields.push("name = ?");
      values.push(result.record.payload_name);
    }

    if (result.record.payload_password) {
      const storedPassword = await resolveStoredPassword(
        result.record.payload_password,
      );
      fields.push("password = ?");
      values.push(storedPassword);
    }

    if (fields.length === 0) {
      // OTP sudah terpakai; commit agar consumed_at tetap tersimpan.
      await connection.commit();
      transactionStarted = false;
      return res.status(400).json({
        success: false,
        message: "Tidak ada perubahan profil yang dapat disimpan.",
      });
    }

    values.push(userId);

    await connection.query(
      `UPDATE users SET ${fields.join(", ")} WHERE id = ?`,
      values,
    );

    const [updatedUsers] = await connection.query(
      "SELECT id, name, whatsapp, role, bengkel_id FROM users WHERE id = ?",
      [userId],
    );

    await connection.commit();
    transactionStarted = false;

    return res.status(200).json({
      success: true,
      message: "Profile berhasil diperbarui",
      user: updatedUsers[0],
    });
  } catch (error) {
    if (transactionStarted) await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};