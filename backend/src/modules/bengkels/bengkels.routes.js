import express from "express";
const router = express.Router();
import * as bengkelController from "./bengkels.controller.js";
import { verifyToken, authorizeRole } from "../../shared/middlewares/auth.js";

// GET /api/bengkels -> Ambil daftar bengkel (Semua role yang login)
router.get("/", verifyToken, bengkelController.getAllBengkels);

// POST /api/bengkels -> Tambah bengkel baru (Hanya Superadmin)
router.post(
  "/",
  verifyToken,
  authorizeRole("superadmin"),
  bengkelController.createBengkel,
);

// DELETE /api/bengkels/:id -> Hapus bengkel permanen (Hanya Superadmin)
router.delete(
  "/:id",
  verifyToken,
  authorizeRole("superadmin"),
  bengkelController.deleteBengkel,
);

export default router;
