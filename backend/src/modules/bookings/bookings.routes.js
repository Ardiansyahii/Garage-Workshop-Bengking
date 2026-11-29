import express from "express";
const router = express.Router();
import * as bookingController from "./bookings.controller.js";
import { verifyToken, authorizeRole } from "../../shared/middlewares/auth.js";

// GET /api/bookings -> Semua yang login bisa melihat
router.get("/", verifyToken, bookingController.getAllBookings);
router.get(
  "/availability",
  verifyToken,
  authorizeRole("pelanggan"),
  bookingController.getAvailableSlots,
);

// POST /api/bookings -> Pelanggan bisa membuat pesanan
router.post(
  "/",
  verifyToken,
  authorizeRole("pelanggan"),
  bookingController.createBooking,
);

router.patch(
  "/:id/cancel",
  verifyToken,
  authorizeRole("pelanggan"),
  bookingController.cancelOwnBooking,
);
router.patch(
  "/cancel",
  verifyToken,
  authorizeRole("pelanggan"),
  bookingController.cancelOwnBooking,
);

router.patch(
  "/:id/reschedule",
  verifyToken,
  authorizeRole("pelanggan"),
  bookingController.rescheduleOwnBooking,
);
router.patch(
  "/reschedule",
  verifyToken,
  authorizeRole("pelanggan"),
  bookingController.rescheduleOwnBooking,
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
