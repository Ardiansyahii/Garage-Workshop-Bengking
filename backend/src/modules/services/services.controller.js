import db from "../../shared/config/db.js";

// ==========================================
// 1. GET: Ambil Layanan Berdasarkan Bengkel (dengan Pagination)
// ==========================================
export const getAllServices = async (req, res, next) => {
  try {
    const { bengkel_id, page = 1, limit = 20, search } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const offset = (pageNum - 1) * limitNum;

    let countQuery = "SELECT COUNT(*) as total FROM services WHERE 1=1";
    let query =
      "SELECT id, bengkel_id, service_name, price, description, created_at FROM services WHERE 1=1";
    let params = [];
    let countParams = [];

    const scopedBengkelId =
      req.user.role === "admin_bengkel" ? req.user.bengkel_id : bengkel_id;
    if (req.user.role === "admin_bengkel" && !scopedBengkelId) {
      return res.status(403).json({
        success: false,
        message: "Akun admin belum terhubung ke bengkel.",
      });
    }
    if (scopedBengkelId) {
      query += " AND bengkel_id = ?";
      countQuery += " AND bengkel_id = ?";
      params.push(scopedBengkelId);
      countParams.push(scopedBengkelId);
    }
    if (search) {
      query += " AND (service_name LIKE ? OR description LIKE ?)";
      countQuery += " AND (service_name LIKE ? OR description LIKE ?)";
      params.push(`%${search}%`, `%${search}%`);
      countParams.push(`%${search}%`, `%${search}%`);
    }

    const [countResult] = await db.query(countQuery, countParams);
    const total = countResult[0].total;

    query += " ORDER BY created_at DESC LIMIT ? OFFSET ?";
    params.push(limitNum, offset);

    const [services] = await db.query(query, params);
    return res.status(200).json({
      success: true,
      data: services,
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
// 2. POST: Tambah Layanan Baru
// ==========================================
export const createService = async (req, res, next) => {
  try {
    const { bengkel_id, service_name, price, description } = req.body;
    const targetBengkelId =
      req.user.role === "admin_bengkel" ? req.user.bengkel_id : bengkel_id;

    if (!targetBengkelId || !service_name?.trim() || !String(price || "").trim()) {
      return res.status(400).json({
        success: false,
        message: "ID Bengkel, Nama Layanan, dan Harga wajib diisi!",
      });
    }

    const [existingBengkel] = await db.query(
      "SELECT id FROM bengkels WHERE id = ?",
      [targetBengkelId],
    );
    if (existingBengkel.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Bengkel tidak ditemukan!",
      });
    }

    await db.query(
      "INSERT INTO services (bengkel_id, service_name, price, description) VALUES (?, ?, ?, ?)",
      [targetBengkelId, service_name.trim(), String(price).trim(), description || ""],
    );

    return res.status(201).json({
      success: true,
      message: "Layanan bengkel berhasil ditambahkan!",
    });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// 3. DELETE: Hapus Layanan
// ==========================================
export const deleteService = async (req, res, next) => {
  const connection = await db.getConnection();
  let transactionStarted = false;
  try {
    const { id } = req.params;

    const branchFilter = req.user.role === "admin_bengkel" ? " AND bengkel_id = ?" : "";
    const params = req.user.role === "admin_bengkel"
      ? [id, req.user.bengkel_id]
      : [id];
    await connection.beginTransaction();
    transactionStarted = true;
    const [existing] = await connection.query(
      `SELECT id FROM services WHERE id = ?${branchFilter} FOR UPDATE`,
      params,
    );
    if (existing.length === 0) {
      await connection.rollback();
      transactionStarted = false;
      return res
        .status(404)
        .json({ success: false, message: "Layanan tidak ditemukan!" });
    }

    const [existingBookings] = await connection.query(
      "SELECT id FROM bookings WHERE service_id = ? LIMIT 1 FOR UPDATE",
      [id],
    );
    if (existingBookings.length > 0) {
      await connection.rollback();
      transactionStarted = false;
      return res.status(409).json({
        success: false,
        message: "Layanan memiliki riwayat booking dan tidak dapat dihapus.",
      });
    }

    await connection.query(
      `DELETE FROM services WHERE id = ?${branchFilter}`,
      params,
    );
    await connection.commit();
    transactionStarted = false;

    return res
      .status(200)
      .json({ success: true, message: "Layanan berhasil dihapus!" });
  } catch (error) {
    if (transactionStarted) await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};