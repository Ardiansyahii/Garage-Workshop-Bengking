import express from "express";
const router = express.Router();
import * as superadminBookingController from "./superadminBookings.controller.js";
import { verifyToken, authorizeRole } from "../../shared/middlewares/auth.js";

// Semua routes di sini khusus Superadmin

// GET /api/superadmin-bookings -> Ambil semua booking global
router.get(
  "/",
  verifyToken,
  authorizeRole("superadmin"),
  superadminBookingController.getAllSuperadminBookings,
);

// PUT /api/superadmin-bookings/:id -> Update status pesanan
router.put(
  "/:id",
  verifyToken,
  authorizeRole("superadmin"),
  superadminBookingController.updateSuperadminBookingStatus,
);

// DELETE /api/superadmin-bookings/:id -> Hapus pesanan
router.delete(
  "/:id",
  verifyToken,
  authorizeRole("superadmin"),
  superadminBookingController.deleteSuperadminBooking,
);

export default router;
