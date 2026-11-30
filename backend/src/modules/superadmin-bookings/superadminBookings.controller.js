import db from "../../shared/config/db.js";
import { updateStatus } from "../bookings/bookings.controller.js";
import {
  ACTIVE_BOOKING_FILTER,
  ACTIVE_BOOKING_FILTER_ALIASED,
  buildArchiveBookingSql,
} from "../bookings/bookingQueryFragments.js";

// ==========================================
// 1. GET: Ambil Semua Data Booking (Superadmin) dengan Pagination
// ==========================================
export const getAllSuperadminBookings = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, search, status } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const offset = (pageNum - 1) * limitNum;

    let countQuery = `
      SELECT COUNT(*) as total
      FROM bookings bk
      LEFT JOIN users u ON bk.user_id = u.id
      LEFT JOIN bengkels b ON bk.bengkel_id = b.id
      WHERE 1=1 AND ${ACTIVE_BOOKING_FILTER_ALIASED("bk")}
    `;
    let query = `
      SELECT bk.id, bk.booking_date, bk.booking_time, bk.booking_code, bk.status,
             u.name AS customer_name, u.whatsapp,
             b.name AS bengkel_name
      FROM bookings bk
      LEFT JOIN users u ON bk.user_id = u.id
      LEFT JOIN bengkels b ON bk.bengkel_id = b.id
      WHERE 1=1 AND ${ACTIVE_BOOKING_FILTER_ALIASED("bk")}
    `;
    let params = [];
    let countParams = [];

    if (search) {
      query += " AND (bk.booking_code LIKE ? OR u.name LIKE ?)";
      countQuery += " AND (bk.booking_code LIKE ? OR u.name LIKE ?)";
      params.push(`%${search}%`, `%${search}%`);
      countParams.push(`%${search}%`, `%${search}%`);
    }
    if (status) {
      query += " AND bk.status = ?";
      countQuery += " AND bk.status = ?";
      params.push(status);
      countParams.push(status);
    }

    const [countResult] = await db.query(countQuery, countParams);
    const total = countResult[0].total;

    query += " ORDER BY bk.booking_date DESC LIMIT ? OFFSET ?";
    params.push(limitNum, offset);

    const [bookings] = await db.query(query, params);
    return res.status(200).json({
      success: true,
      data: bookings,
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
// 2. PUT: Ubah Status Booking (Superadmin)
// ==========================================
export const updateSuperadminBookingStatus = async (req, res, next) => {
  return updateStatus(req, res, next);
};

// ==========================================
// 3. DELETE: Arsipkan Booking (Superadmin)
// ==========================================
export const deleteSuperadminBooking = async (req, res, next) => {
  try {
    const { id } = req.params;

    const [existing] = await db.query(
      `SELECT id FROM bookings WHERE id = ? AND ${ACTIVE_BOOKING_FILTER}`,
      [id],
    );
    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Booking tidak ditemukan!",
      });
    }

    await db.query(buildArchiveBookingSql(), [id]);

    return res
      .status(200)
      .json({ success: true, message: "Data pesanan berhasil diarsipkan!" });
  } catch (error) {
    next(error);
  }
};