import express from "express";
const router = express.Router();
import * as bookingController from "./bookings.controller.js";
import { verifyToken, authorizeRole } from "../../shared/middlewares/auth.js";

// GET /api/bookings -> Semua yang login bisa melihat
router.get("/", verifyToken, bookingController.getAllBookings);

// POST /api/bookings -> Pelanggan bisa membuat pesanan
router.post(
  "/",
  verifyToken,
  authorizeRole("pelanggan"),
  bookingController.createBooking,
);

// PATCH /api/bookings/:id/status -> Admin bengkel update status
router.patch(
  "/:id/status",
  verifyToken,
  authorizeRole("admin_bengkel", "superadmin"),
  bookingController.updateStatus,
);

// DELETE /api/bookings/:id -> Admin bengkel atau superadmin hapus
router.delete(
  "/:id",
  verifyToken,
  authorizeRole("admin_bengkel", "superadmin"),
  bookingController.deleteBooking,
);

export default router;
