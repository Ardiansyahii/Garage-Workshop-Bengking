import express from "express";
const router = express.Router();
import * as vehicleController from "./vehicles.controller.js";
import { verifyToken, authorizeRole } from "../../shared/middlewares/auth.js";

// GET /api/vehicles -> Ambil daftar kendaraan (Semua role yang login)
router.get("/", verifyToken, vehicleController.getAllVehicles);

// POST /api/vehicles -> Tambah kendaraan baru (Admin bengkel & Superadmin)
router.post(
  "/",
  verifyToken,
  authorizeRole("admin_bengkel", "superadmin"),
  vehicleController.createVehicle,
);

// DELETE /api/vehicles/:id -> Hapus kendaraan (Admin bengkel & Superadmin)
router.delete(
  "/:id",
  verifyToken,
  authorizeRole("admin_bengkel", "superadmin"),
  vehicleController.deleteVehicle,
);

export default router;
