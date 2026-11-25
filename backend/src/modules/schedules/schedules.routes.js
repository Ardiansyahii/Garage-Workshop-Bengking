import express from "express";
const router = express.Router();
import * as scheduleController from "./schedules.controller.js";
import { verifyToken, authorizeRole } from "../../shared/middlewares/auth.js";

// GET /api/schedules/:bengkel_id -> Ambil jadwal operasional per bengkel
router.get(
  "/:bengkel_id",
  verifyToken,
  scheduleController.getSchedulesByBengkel,
);

// POST /api/schedules -> Tambah jadwal operasional baru (Admin bengkel & Superadmin)
router.post(
  "/",
  verifyToken,
  authorizeRole("admin_bengkel", "superadmin"),
  scheduleController.createSchedule,
);

// PUT /api/schedules/:id -> Edit jadwal operasional (Admin bengkel & Superadmin)
router.put(
  "/:id",
  verifyToken,
  authorizeRole("admin_bengkel", "superadmin"),
  scheduleController.updateSchedule,
);

// DELETE /api/schedules/:id -> Hapus jadwal operasional (Admin bengkel & Superadmin)
router.delete(
  "/:id",
  verifyToken,
  authorizeRole("admin_bengkel", "superadmin"),
  scheduleController.deleteSchedule,
);

export default router;
