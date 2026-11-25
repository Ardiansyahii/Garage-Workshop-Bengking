import express from "express";
const router = express.Router();
import * as serviceController from "./services.controller.js";
import { verifyToken, authorizeRole } from "../../shared/middlewares/auth.js";

// GET /api/services -> Ambil daftar layanan (Semua role yang login)
router.get("/", verifyToken, serviceController.getAllServices);

// POST /api/services -> Tambah layanan baru (Admin bengkel & Superadmin)
router.post(
  "/",
  verifyToken,
  authorizeRole("admin_bengkel", "superadmin"),
  serviceController.createService,
);

// DELETE /api/services/:id -> Hapus layanan (Admin bengkel & Superadmin)
router.delete(
  "/:id",
  verifyToken,
  authorizeRole("admin_bengkel", "superadmin"),
  serviceController.deleteService,
);

export default router;
