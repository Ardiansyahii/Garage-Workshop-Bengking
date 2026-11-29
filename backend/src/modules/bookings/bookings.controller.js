import db from "../../shared/config/db.js";
import { sendWhatsAppNotification } from "../../shared/utils/fonnte.js";
import { generateBookingCode } from "../../shared/utils/helpers.js";
import {
  getDayName,
  getHourlySlots,
  getTimeInMinutes,
  isBookableDate,
  isBookableDateTime,
  canTransitionBookingStatus,
  normalizeBookingReason,
} from "./bookingRules.js";
import {
  ACTIVE_BOOKING_FILTER,
  ACTIVE_BOOKING_FILTER_ALIASED,
  buildArchiveBookingSql,
} from "./bookingQueryFragments.js";

const ACTIVE_BOOKING_STATUSES = ["Menunggu", "Diproses"];

const validateAndLockSlot = async (
  connection,
  bengkelId,
  bookingDate,
  bookingTime,
  excludeBookingId = null,
) => {
  const dayName = getDayName(bookingDate);
  const requestedMinutes = getTimeInMinutes(bookingTime);
  if (!isBookableDateTime(bookingDate, bookingTime)) {
    return {
      status: 400,
      message: requestedMinutes === null
        ? "Format jam booking tidak valid."
        : "Tanggal atau jam booking sudah lewat atau tidak valid.",
    };
  }

  const [schedules] = await connection.query(
    "SELECT open_time, close_time, is_closed, slot_capacity FROM schedules WHERE bengkel_id = ? AND day_name = ? FOR UPDATE",
    [bengkelId, dayName],
  );
  const schedule = schedules[0];
  if (!schedule || schedule.is_closed) {
    return { status: 400, message: "Bengkel tutup pada tanggal tersebut." };
  }

  const slots = getHourlySlots(schedule.open_time, schedule.close_time);
  const requestedTime = `${String(Math.floor(requestedMinutes / 60)).padStart(2, "0")}:${String(requestedMinutes % 60).padStart(2, "0")}`;
  if (!slots.includes(requestedTime)) {
    return {
      status: 400,
      message: "Pilih slot satu jam yang tersedia pada jam operasional bengkel.",
    };
  }

  const conditions = [
    "bengkel_id = ?",
    "booking_date = ?",
    "booking_time = ?",
    "status IN (?, ?)",
    ACTIVE_BOOKING_FILTER,
  ];
  const params = [
    bengkelId,
    bookingDate,
    requestedTime,
    ...ACTIVE_BOOKING_STATUSES,
  ];
  if (excludeBookingId !== null) {
    conditions.push("id != ?");
    params.push(excludeBookingId);
  }

  const [occupied] = await connection.query(
    `SELECT id FROM bookings WHERE ${conditions.join(" AND ")} FOR UPDATE`,
    params,
  );
  if (occupied.length >= Number(schedule.slot_capacity || 3)) {
    return { status: 409, message: "Slot pada jam tersebut sudah penuh." };
  }

  return { bookingTime: requestedTime };
};

// ==========================================
// 1. GET: Ambil & Cari Data Booking (dengan Pagination)
// ==========================================
export const getAllBookings = async (req, res, next) => {
  try {
    const { user_id, bengkel_id, search, page = 1, limit = 20 } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const offset = (pageNum - 1) * limitNum;

    const filters = [ACTIVE_BOOKING_FILTER_ALIASED("b")];
    const filterParams = [];
    if (req.user.role === "pelanggan") {
      filters.push("b.user_id = ?");
      filterParams.push(req.user.id);
    } else if (req.user.role === "admin_bengkel") {
      if (!req.user.bengkel_id) {
        return res.status(403).json({ success: false, message: "Akun admin belum terhubung ke bengkel." });
      }
      filters.push("b.bengkel_id = ?");
      filterParams.push(req.user.bengkel_id);
    } else if (req.user.role === "superadmin") {
      if (user_id) {
        filters.push("b.user_id = ?");
        filterParams.push(user_id);
      }
      if (bengkel_id) {
        filters.push("b.bengkel_id = ?");
        filterParams.push(bengkel_id);
      }
    } else {
      return res.status(403).json({ success: false, message: "Role tidak diizinkan." });
    }

    let countQuery = `
      SELECT COUNT(*) as total
      FROM bookings b
      JOIN users u ON b.user_id = u.id
      WHERE 1=1 ${filters.length ? `AND ${filters.join(" AND ")}` : ""}
    `;
    let query = `
      SELECT b.id, b.booking_date, b.booking_time, b.booking_code, b.status, b.created_at,
             u.name as customer_name, u.whatsapp as whatsapp_number,
             v.vehicle_name, v.license_plate,
             s.service_name, b.service_price_snapshot AS price,
             (b.service_price_snapshot_source = 'migration') AS price_is_estimate,
             b.cancellation_reason, b.latest_reschedule_reason,
             bk.name as bengkel_name
      FROM bookings b
      JOIN users u ON b.user_id = u.id
      JOIN vehicles v ON b.vehicle_id = v.id
      JOIN services s ON b.service_id = s.id
      JOIN bengkels bk ON b.bengkel_id = bk.id
      WHERE 1=1 ${filters.length ? `AND ${filters.join(" AND ")}` : ""}
    `;
    const params = [...filterParams];
    const countParams = [...filterParams];

    if (search) {
      query += " AND (b.booking_code LIKE ? OR u.name LIKE ?)";
      countQuery += " AND (b.booking_code LIKE ? OR u.name LIKE ?)";
      params.push(`%${search}%`, `%${search}%`);
      countParams.push(`%${search}%`, `%${search}%`);
    }

    const [countResult] = await db.query(countQuery, countParams);
    const total = countResult[0].total;

    query += " ORDER BY b.booking_date ASC, b.booking_time ASC LIMIT ? OFFSET ?";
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

export const getAvailableSlots = async (req, res, next) => {
  try {
    const { bengkel_id, date } = req.query;
    if (!bengkel_id || !isBookableDate(date)) {
      return res.status(400).json({
        success: false,
        message: "Bengkel dan tanggal booking yang valid wajib diisi.",
      });
    }

    const dayName = getDayName(date);
    const [schedules] = await db.query(
      "SELECT open_time, close_time, is_closed, slot_capacity FROM schedules WHERE bengkel_id = ? AND day_name = ?",
      [bengkel_id, dayName],
    );
    const schedule = schedules[0];
    if (!schedule || schedule.is_closed) {
      return res.status(200).json({ success: true, data: [] });
    }

    const now = new Date();
    const slots = getHourlySlots(schedule.open_time, schedule.close_time).filter(
      (time) => isBookableDateTime(date, time, now),
    );
    const [bookings] = await db.query(
      `SELECT booking_time, COUNT(*) AS total FROM bookings
       WHERE bengkel_id = ? AND booking_date = ? AND status IN (?, ?) AND ${ACTIVE_BOOKING_FILTER}
       GROUP BY booking_time`,
      [bengkel_id, date, ...ACTIVE_BOOKING_STATUSES],
    );
    const bookedByTime = new Map(
      bookings.map((booking) => [
        String(booking.booking_time).slice(0, 5),
        Number(booking.total),
      ]),
    );
    const capacity = Number(schedule.slot_capacity || 3);

    return res.status(200).json({
      success: true,
      data: slots.map((time) => {
        const booked = bookedByTime.get(time) || 0;
        return {
          time,
          capacity,
          booked,
          available: Math.max(0, capacity - booked),
        };
      }),
    });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// 2. POST: Membuat Booking Baru (+ Notifikasi WA)
// ==========================================
export const createBooking = async (req, res, next) => {
  const connection = await db.getConnection();
  let transactionStarted = false;
  let customer = null;
  let bengkelName = null;
  let admins = [];
  let bookingCode = null;
  try {
    await connection.beginTransaction();
    transactionStarted = true;

    const {
      bengkel_id,
      vehicle_id,
      service_id,
      booking_date,
      booking_time,
      vehicle_name,
      license_plate,
    } = req.body;

    if (!bengkel_id || !service_id || !booking_date || !booking_time) {
      await connection.rollback();
      transactionStarted = false;
      return res
        .status(400)
        .json({ success: false, message: "Semua data booking wajib diisi!" });
    }

    const userId = req.user.id;
    const [users] = await connection.query(
      "SELECT id, name, whatsapp FROM users WHERE id = ? AND role = 'pelanggan'",
      [userId],
    );
    if (!users.length) {
      await connection.rollback();
      transactionStarted = false;
      return res.status(404).json({ success: false, message: "Pelanggan tidak ditemukan." });
    }
    customer = users[0];

    const [services] = await connection.query(
      "SELECT id, price FROM services WHERE id = ? AND bengkel_id = ?",
      [service_id, bengkel_id],
    );
    if (!services.length) {
      await connection.rollback();
      transactionStarted = false;
      return res.status(400).json({ success: false, message: "Layanan tidak tersedia di bengkel ini." });
    }

    const slot = await validateAndLockSlot(
      connection,
      bengkel_id,
      booking_date,
      booking_time,
    );
    if (slot.status) {
      await connection.rollback();
      transactionStarted = false;
      return res.status(slot.status).json({ success: false, message: slot.message });
    }

    let resolvedVehicleId = vehicle_id;

    if (resolvedVehicleId) {
      const [vehicles] = await connection.query(
        "SELECT id FROM vehicles WHERE id = ? AND user_id = ?",
        [resolvedVehicleId, userId],
      );
      if (!vehicles.length) {
        await connection.rollback();
        transactionStarted = false;
        return res.status(400).json({ success: false, message: "Kendaraan tidak valid." });
      }
    } else {
      if (!vehicle_name || !license_plate) {
        await connection.rollback();
        transactionStarted = false;
        return res.status(400).json({
          success: false,
          message: "Data kendaraan wajib diisi: nama kendaraan dan plat nomor.",
        });
      }

      const normalizedPlate = String(license_plate).trim().toUpperCase();
      const normalizedVehicleName = String(vehicle_name).trim();

      const [existingVehicle] = await connection.query(
        "SELECT id FROM vehicles WHERE user_id = ? AND license_plate = ? LIMIT 1",
        [userId, normalizedPlate],
      );

      if (existingVehicle.length > 0) {
        resolvedVehicleId = existingVehicle[0].id;
      } else {
        const [vehicleResult] = await connection.query(
          "INSERT INTO vehicles (user_id, vehicle_name, license_plate) VALUES (?, ?, ?)",
          [userId, normalizedVehicleName, normalizedPlate],
        );
        resolvedVehicleId = vehicleResult.insertId;
      }
    }

    bookingCode = generateBookingCode();

    await connection.query(
      "INSERT INTO bookings (user_id, bengkel_id, vehicle_id, service_id, service_price_snapshot, service_price_snapshot_source, booking_date, booking_time, booking_code, status) VALUES (?, ?, ?, ?, ?, 'booking', ?, ?, ?, 'Menunggu')",
      [
        userId,
        bengkel_id,
        resolvedVehicleId,
        service_id,
        services[0].price,
        booking_date,
        slot.bookingTime,
        bookingCode,
      ],
    );

    const [bengkels] = await connection.query(
      "SELECT name FROM bengkels WHERE id = ?",
      [bengkel_id],
    );
    bengkelName = bengkels[0]?.name || "Bengkel";
    const [adminRows] = await connection.query(
      "SELECT whatsapp FROM users WHERE role = 'admin_bengkel' AND bengkel_id = ?",
      [bengkel_id],
    );
    admins = adminRows;

    await connection.commit();
    transactionStarted = false;
    const message = `Halo Kak *${customer.name}*,\n\nTerima kasih telah melakukan booking servis di *${bengkelName}*.\n\nDetail Booking:\n- Kode Booking: *${bookingCode}*\n- Tanggal: ${booking_date}\n- Jam: ${slot.bookingTime}\n- Status: Menunggu Konfirmasi\n\nSilakan datang tepat waktu ya!`;
    sendWhatsAppNotification(customer.whatsapp, message).catch((error) =>
      console.error("Gagal mengirim notifikasi booking pelanggan:", error.message),
    );
    const adminMessage = `📌 Booking baru masuk!\n\nKode Booking: *${bookingCode}*\nPelanggan: *${customer.name}*\nTanggal: ${booking_date}\nJam: ${slot.bookingTime}\n\nSegera lakukan konfirmasi dan persiapan servis.`;
    for (const admin of admins) {
      if (admin.whatsapp) {
        sendWhatsAppNotification(admin.whatsapp, adminMessage).catch((error) =>
          console.error("Gagal mengirim notifikasi booking admin:", error.message),
        );
      }
    }
    return res.status(201).json({
      success: true,
      message: "Booking berhasil dibuat!",
      booking_code: bookingCode,
    });
  } catch (error) {
    if (transactionStarted) await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};

export const cancelOwnBooking = async (req, res, next) => {
  try {
    const bookingId = req.params.id || req.body.booking_id;
    const reason = normalizeBookingReason(req.body.reason);
    if (!reason) {
      return res.status(400).json({
        success: false,
        message: "Alasan pembatalan wajib diisi dan maksimal 500 karakter.",
      });
    }
    if (!bookingId) {
      return res.status(400).json({ success: false, message: "ID booking wajib diisi." });
    }
    const [result] = await db.query(
      `UPDATE bookings SET status = 'Batal', cancellation_reason = ?
       WHERE id = ? AND user_id = ? AND status = 'Menunggu' AND ${ACTIVE_BOOKING_FILTER}`,
      [reason, bookingId, req.user.id],
    );
    if (result.affectedRows === 0) {
      return res.status(409).json({
        success: false,
        message: "Booking tidak ditemukan atau sudah tidak dapat dibatalkan.",
      });
    }
    return res.status(200).json({ success: true, message: "Booking berhasil dibatalkan." });
  } catch (error) {
    next(error);
  }
};

export const rescheduleOwnBooking = async (req, res, next) => {
  const bookingId = req.params.id || req.body.booking_id;
  if (!bookingId) {
    return res.status(400).json({ success: false, message: "ID booking wajib diisi." });
  }
  const connection = await db.getConnection();
  let transactionStarted = false;
  try {
    await connection.beginTransaction();
    transactionStarted = true;
    const [bookingReferences] = await connection.query(
      `SELECT id, bengkel_id, status FROM bookings
       WHERE id = ? AND user_id = ? AND ${ACTIVE_BOOKING_FILTER}`,
      [bookingId, req.user.id],
    );
    const bookingReference = bookingReferences[0];
    if (!bookingReference || bookingReference.status !== "Menunggu") {
      await connection.rollback();
      transactionStarted = false;
      return res.status(409).json({
        success: false,
        message: "Hanya booking berstatus Menunggu yang dapat diubah jadwalnya.",
      });
    }

    const bookingDate = req.body.booking_date || req.body.new_date;
    const bookingTime = req.body.booking_time || req.body.new_time;
    const reason = normalizeBookingReason(req.body.reason);
    if (!reason) {
      await connection.rollback();
      transactionStarted = false;
      return res.status(400).json({
        success: false,
        message: "Alasan perubahan jadwal wajib diisi dan maksimal 500 karakter.",
      });
    }
    const slot = await validateAndLockSlot(
      connection,
      bookingReference.bengkel_id,
      bookingDate,
      bookingTime,
      bookingReference.id,
    );
    if (slot.status) {
      await connection.rollback();
      transactionStarted = false;
      return res.status(slot.status).json({ success: false, message: slot.message });
    }

    const [bookings] = await connection.query(
      `SELECT id, status FROM bookings
       WHERE id = ? AND user_id = ? AND ${ACTIVE_BOOKING_FILTER} FOR UPDATE`,
      [bookingReference.id, req.user.id],
    );
    const booking = bookings[0];
    if (!booking || booking.status !== "Menunggu") {
      await connection.rollback();
      transactionStarted = false;
      return res.status(409).json({
        success: false,
        message: "Hanya booking berstatus Menunggu yang dapat diubah jadwalnya.",
      });
    }

    await connection.query(
      `UPDATE bookings SET booking_date = ?, booking_time = ?, latest_reschedule_reason = ?
       WHERE id = ? AND user_id = ? AND status = 'Menunggu' AND ${ACTIVE_BOOKING_FILTER}`,
      [bookingDate, slot.bookingTime, reason, booking.id, req.user.id],
    );
    await connection.commit();
    transactionStarted = false;
    return res.status(200).json({ success: true, message: "Jadwal booking berhasil diperbarui." });
  } catch (error) {
    if (transactionStarted) await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};

// ==========================================
// 3. PATCH: Ubah Status Booking (+ Notifikasi WA)
// ==========================================
export const updateStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const validStatuses = ["Menunggu", "Diproses", "Selesai", "Batal"];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status tidak valid! Status harus salah satu dari: Menunggu, Diproses, Selesai, Batal.",
      });
    }

    let cancellationReason = null;
    if (status === "Batal") {
      cancellationReason = normalizeBookingReason(req.body.reason);
      if (!cancellationReason) {
        return res.status(400).json({
          success: false,
          message: "Alasan pembatalan wajib diisi dan maksimal 500 karakter.",
        });
      }
    }

    const branchFilter = req.user.role === "admin_bengkel" ? " AND bengkel_id = ?" : "";
    const selectParams = req.user.role === "admin_bengkel"
      ? [id, req.user.bengkel_id]
      : [id];
    const [existing] = await db.query(
      `SELECT id, status FROM bookings WHERE id = ? AND ${ACTIVE_BOOKING_FILTER}${branchFilter}`,
      selectParams,
    );
    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Booking tidak ditemukan!",
      });
    }

    if (!canTransitionBookingStatus(existing[0].status, status)) {
      return res.status(409).json({
        success: false,
        message: `Status ${existing[0].status} tidak dapat diubah menjadi ${status}.`,
      });
    }

    const cancellationSet = status === "Batal" ? ", cancellation_reason = ?" : "";
    const updateParams = [status];
    if (status === "Batal") updateParams.push(cancellationReason);
    updateParams.push(id, existing[0].status);
    if (req.user.role === "admin_bengkel") {
      updateParams.push(req.user.bengkel_id);
    }
    const [updateResult] = await db.query(
      `UPDATE bookings SET status = ?${cancellationSet}
       WHERE id = ? AND status = ? AND ${ACTIVE_BOOKING_FILTER}${branchFilter}`,
      updateParams,
    );
    if (updateResult.affectedRows === 0) {
      return res.status(409).json({
        success: false,
        message: "Status booking berubah bersamaan. Muat ulang dan coba lagi.",
      });
    }

    const [bookingDetails] = await db.query(
      `
      SELECT b.booking_code, b.status, u.whatsapp, u.name as customer_name, bk.name as bengkel_name 
      FROM bookings b
      JOIN users u ON b.user_id = u.id
      JOIN bengkels bk ON b.bengkel_id = bk.id
      WHERE b.id = ? AND ${ACTIVE_BOOKING_FILTER_ALIASED("b")}
    `,
      [id],
    );

    if (bookingDetails.length > 0) {
      const item = bookingDetails[0];

      let statusMessage = `Status booking servis Anda dengan kode *${item.booking_code}* di *${item.bengkel_name}* kini telah berubah menjadi: *${status}*.`;

      if (status === "Diproses") {
        statusMessage = `Kendaraan Anda sedang dalam proses pengerjaan oleh mekanik di *${item.bengkel_name}*. Mohon ditunggu ya!`;
      } else if (status === "Selesai") {
        statusMessage = `Yay! Servis kendaraan Anda dengan kode *${item.booking_code}* telah *SELESAI*. Silakan ambil kendaraan di *${item.bengkel_name}*. Terima kasih!`;
      }

      const message = `Halo *${item.customer_name}*,\n\n${statusMessage}`;

      sendWhatsAppNotification(item.whatsapp, message).catch((error) =>
        console.error("Gagal mengirim notifikasi perubahan status:", error.message),
      );
    }

    return res.status(200).json({
      success: true,
      message: `Status berhasil diubah menjadi ${status}!`,
    });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// 4. DELETE: Arsipkan Booking (soft-delete)
// ==========================================
export const deleteBooking = async (req, res, next) => {
  try {
    const { id } = req.params;
    const branchFilter = req.user.role === "admin_bengkel" ? " AND bengkel_id = ?" : "";
    const params = req.user.role === "admin_bengkel"
      ? [id, req.user.bengkel_id]
      : [id];
    const [existing] = await db.query(
      `SELECT id FROM bookings WHERE id = ? AND ${ACTIVE_BOOKING_FILTER}${branchFilter}`,
      params,
    );
    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Booking tidak ditemukan!",
      });
    }

    await db.query(
      buildArchiveBookingSql(branchFilter),
      req.user.role === "admin_bengkel"
        ? [id, req.user.bengkel_id]
        : [id],
    );

    return res
      .status(200)
      .json({ success: true, message: "Riwayat booking berhasil diarsipkan!" });
  } catch (error) {
    next(error);
  }
};
