import db from "../../shared/config/db.js";
import { getTimeInMinutes } from "../bookings/bookingRules.js";

const DAY_NAMES = new Set([
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
  "Minggu",
]);

const normalizeSchedule = ({ day_name, open_time, close_time, is_closed, slot_capacity }) => {
  const closed = is_closed === true || is_closed === 1 || is_closed === "1";
  const capacity = Number(slot_capacity ?? 3);
  if (!DAY_NAMES.has(day_name)) {
    return { error: "Nama hari tidak valid." };
  }
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 100) {
    return { error: "Kapasitas slot harus berupa angka antara 1 dan 100." };
  }

  const opensAt = closed ? "00:00:00" : open_time;
  const closesAt = closed ? "00:00:00" : close_time;
  if (!closed) {
    const openingMinutes = getTimeInMinutes(opensAt);
    const closingMinutes = getTimeInMinutes(closesAt);
    if (
      openingMinutes === null ||
      closingMinutes === null ||
      closingMinutes <= openingMinutes
    ) {
      return { error: "Jam tutup harus lebih akhir daripada jam buka." };
    }
  }

  return {
    value: {
      day_name,
      open_time: opensAt,
      close_time: closesAt,
      is_closed: closed ? 1 : 0,
      slot_capacity: capacity,
    },
  };
};

// ==========================================
// 1. GET: Ambil Jadwal berdasarkan Bengkel ID
// ==========================================
export const getSchedulesByBengkel = async (req, res, next) => {
  try {
    const { bengkel_id } = req.params;
    if (
      req.user.role === "admin_bengkel" &&
      String(req.user.bengkel_id) !== String(bengkel_id)
    ) {
      return res.status(403).json({ success: false, message: "Akses jadwal bengkel ditolak." });
    }
    const [schedules] = await db.query(
      "SELECT id, bengkel_id, day_name, open_time, close_time, is_closed, slot_capacity FROM schedules WHERE bengkel_id = ? ORDER BY id ASC",
      [bengkel_id],
    );
    return res.status(200).json({ success: true, data: schedules });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// 2. POST: Tambah Jadwal Operasional
// ==========================================
export const createSchedule = async (req, res, next) => {
  try {
    const { bengkel_id, day_name } = req.body;
    const targetBengkelId =
      req.user.role === "admin_bengkel" ? req.user.bengkel_id : bengkel_id;

    if (!targetBengkelId || !day_name) {
      return res
        .status(400)
        .json({ success: false, message: "Bengkel dan Hari wajib diisi!" });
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

    const [existingSchedule] = await db.query(
      "SELECT id FROM schedules WHERE bengkel_id = ? AND day_name = ?",
      [targetBengkelId, day_name],
    );
    if (existingSchedule.length > 0) {
      return res.status(400).json({
        success: false,
        message: "Jadwal untuk hari ini sudah ada! Gunakan PUT untuk mengupdate.",
      });
    }

    const normalized = normalizeSchedule(req.body);
    if (normalized.error) {
      return res.status(400).json({ success: false, message: normalized.error });
    }

    await db.query(
      "INSERT INTO schedules (bengkel_id, day_name, open_time, close_time, is_closed, slot_capacity) VALUES (?, ?, ?, ?, ?, ?)",
      [
        targetBengkelId,
        normalized.value.day_name,
        normalized.value.open_time,
        normalized.value.close_time,
        normalized.value.is_closed,
        normalized.value.slot_capacity,
      ],
    );

    return res.status(201).json({
      success: true,
      message: "Jadwal operasional berhasil ditambahkan!",
    });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// 3. PUT: Update/Edit Jadwal
// ==========================================
export const updateSchedule = async (req, res, next) => {
  try {
    const { id } = req.params;
    const [existing] = await db.query(
      "SELECT id, bengkel_id FROM schedules WHERE id = ?",
      [id],
    );
    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Jadwal tidak ditemukan!",
      });
    }

    if (
      req.user.role === "admin_bengkel" &&
      Number(existing[0].bengkel_id) !== Number(req.user.bengkel_id)
    ) {
      return res.status(403).json({ success: false, message: "Akses jadwal bengkel ditolak." });
    }

    const normalized = normalizeSchedule(req.body);
    if (normalized.error) {
      return res.status(400).json({ success: false, message: normalized.error });
    }

    const [duplicateDay] = await db.query(
      "SELECT id FROM schedules WHERE bengkel_id = ? AND day_name = ? AND id != ?",
      [existing[0].bengkel_id, normalized.value.day_name, id],
    );
    if (duplicateDay.length > 0) {
      return res.status(409).json({
        success: false,
        message: "Jadwal untuk hari tersebut sudah ada.",
      });
    }

    await db.query(
      "UPDATE schedules SET day_name = ?, open_time = ?, close_time = ?, is_closed = ?, slot_capacity = ? WHERE id = ?",
      [
        normalized.value.day_name,
        normalized.value.open_time,
        normalized.value.close_time,
        normalized.value.is_closed,
        normalized.value.slot_capacity,
        id,
      ],
    );

    return res
      .status(200)
      .json({ success: true, message: "Jadwal berhasil diperbarui!" });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// 4. DELETE: Hapus Jadwal
// ==========================================
export const deleteSchedule = async (req, res, next) => {
  try {
    const { id } = req.params;

    const [existing] = await db.query(
      "SELECT id, bengkel_id FROM schedules WHERE id = ?",
      [id],
    );
    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Jadwal tidak ditemukan!",
      });
    }

    if (
      req.user.role === "admin_bengkel" &&
      Number(existing[0].bengkel_id) !== Number(req.user.bengkel_id)
    ) {
      return res.status(403).json({ success: false, message: "Akses jadwal bengkel ditolak." });
    }

    await db.query("DELETE FROM schedules WHERE id = ?", [id]);

    return res
      .status(200)
      .json({ success: true, message: "Jadwal berhasil dihapus!" });
  } catch (error) {
    next(error);
  }
};