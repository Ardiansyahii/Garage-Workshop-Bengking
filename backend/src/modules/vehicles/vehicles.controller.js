import db from "../../shared/config/db.js";

// ==========================================
// 1. GET: Ambil Kendaraan (dengan Pagination)
// ==========================================
export const getAllVehicles = async (req, res, next) => {
  try {
    const { user_id, page = 1, limit = 20 } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const offset = (pageNum - 1) * limitNum;

    let countQuery = `
      SELECT COUNT(*) as total
      FROM vehicles v 
      LEFT JOIN users u ON v.user_id = u.id 
      WHERE 1=1
    `;
    let query = `
      SELECT v.id, v.user_id, v.vehicle_name, v.license_plate, v.created_at,
             u.name as customer_name, u.whatsapp as customer_whatsapp 
      FROM vehicles v 
      LEFT JOIN users u ON v.user_id = u.id 
      WHERE 1=1
    `;
    let params = [];
    let countParams = [];

    if (req.user.role === "pelanggan") {
      query += " AND v.user_id = ?";
      countQuery += " AND v.user_id = ?";
      params.push(req.user.id);
      countParams.push(req.user.id);
    } else if (req.user.role === "admin_bengkel") {
      query += " AND EXISTS (SELECT 1 FROM bookings b WHERE b.vehicle_id = v.id AND b.bengkel_id = ?)";
      countQuery += " AND EXISTS (SELECT 1 FROM bookings b WHERE b.vehicle_id = v.id AND b.bengkel_id = ?)";
      params.push(req.user.bengkel_id);
      countParams.push(req.user.bengkel_id);
    } else if (req.user.role === "superadmin" && user_id) {
      query += " AND v.user_id = ?";
      countQuery += " AND v.user_id = ?";
      params.push(user_id);
      countParams.push(user_id);
    } else if (req.user.role !== "superadmin") {
      return res.status(403).json({ success: false, message: "Role tidak diizinkan." });
    }

    const [countResult] = await db.query(countQuery, countParams);
    const total = countResult[0].total;

    query += " ORDER BY v.created_at DESC LIMIT ? OFFSET ?";
    params.push(limitNum, offset);

    const [vehicles] = await db.query(query, params);
    return res.status(200).json({
      success: true,
      data: vehicles,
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
// 2. POST: Tambah Kendaraan Baru
// ==========================================
export const createVehicle = async (req, res, next) => {
  try {
    const { user_id, vehicle_name, license_plate } = req.body;

    if (!user_id || !vehicle_name?.trim() || !license_plate?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Data pelanggan, nama kendaraan, dan plat nomor wajib diisi!",
      });
    }

    const userQuery = req.user.role === "admin_bengkel"
      ? "SELECT u.id FROM users u WHERE u.id = ? AND u.role = 'pelanggan' AND EXISTS (SELECT 1 FROM bookings b WHERE b.user_id = u.id AND b.bengkel_id = ?)"
      : "SELECT id FROM users WHERE id = ? AND role = 'pelanggan'";
    const userParams = req.user.role === "admin_bengkel"
      ? [user_id, req.user.bengkel_id]
      : [user_id];
    const [existingUser] = await db.query(userQuery, userParams);
    if (existingUser.length === 0) {
      return res.status(400).json({
        success: false,
        message: "User tidak ditemukan!",
      });
    }

    const normalizedPlate = String(license_plate).trim().toUpperCase();
    const normalizedVehicleName = String(vehicle_name).trim();

    const [existingVehicle] = await db.query(
      "SELECT id FROM vehicles WHERE user_id = ? AND license_plate = ? LIMIT 1",
      [user_id, normalizedPlate],
    );
    if (existingVehicle.length > 0) {
      return res.status(400).json({
        success: false,
        message: "Kendaraan dengan plat nomor ini sudah terdaftar!",
      });
    }

    await db.query(
      "INSERT INTO vehicles (user_id, vehicle_name, license_plate) VALUES (?, ?, ?)",
      [user_id, normalizedVehicleName, normalizedPlate],
    );

    return res.status(201).json({
      success: true,
      message: "Kendaraan berhasil ditambahkan!",
    });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// 3. DELETE: Hapus Kendaraan
// ==========================================
export const deleteVehicle = async (req, res, next) => {
  const connection = await db.getConnection();
  let transactionStarted = false;
  try {
    const { id } = req.params;

    await connection.beginTransaction();
    transactionStarted = true;
    const [existing] = await connection.query(
      "SELECT id FROM vehicles WHERE id = ? FOR UPDATE",
      [id],
    );
    if (existing.length === 0) {
      await connection.rollback();
      transactionStarted = false;
      return res.status(404).json({
        success: false,
        message: "Kendaraan tidak ditemukan!",
      });
    }

    if (req.user.role === "admin_bengkel") {
      const [branchBookings] = await connection.query(
        "SELECT id FROM bookings WHERE vehicle_id = ? AND bengkel_id = ? LIMIT 1 FOR UPDATE",
        [id, req.user.bengkel_id],
      );
      if (branchBookings.length === 0) {
        await connection.rollback();
        transactionStarted = false;
        return res.status(404).json({
          success: false,
          message: "Kendaraan tidak ditemukan!",
        });
      }
    }

    const [existingBookings] = await connection.query(
      "SELECT id FROM bookings WHERE vehicle_id = ? LIMIT 1 FOR UPDATE",
      [id],
    );
    if (existingBookings.length > 0) {
      await connection.rollback();
      transactionStarted = false;
      return res.status(409).json({
        success: false,
        message: "Kendaraan memiliki riwayat booking dan tidak dapat dihapus.",
      });
    }

    await connection.query("DELETE FROM vehicles WHERE id = ?", [id]);
    await connection.commit();
    transactionStarted = false;

    return res.status(200).json({
      success: true,
      message: "Kendaraan berhasil dihapus!",
    });
  } catch (error) {
    if (transactionStarted) await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};