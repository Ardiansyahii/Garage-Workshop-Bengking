import express from "express";
const router = express.Router();
import * as userController from "./users.controller.js";
import { verifyToken, authorizeRole } from "../../shared/middlewares/auth.js";

// Profile user yang sedang login (semua role yang punya token)
router.get("/profile", verifyToken, userController.getProfile);
router.post(
  "/profile/request-update-otp",
  verifyToken,
  userController.requestProfileUpdateOtp,
);
router.put("/profile", verifyToken, userController.updateProfile);

// GET /api/users -> Ambil daftar pelanggan (Admin bengkel & Superadmin)
router.get(
  "/",
  verifyToken,
  authorizeRole("admin_bengkel", "superadmin"),
  userController.getAllUsers,
);

// POST /api/users -> Tambah pelanggan baru dari Web Admin (Admin bengkel & Superadmin)
router.post(
  "/",
  verifyToken,
  authorizeRole("admin_bengkel", "superadmin"),
  userController.createUser,
);

// DELETE /api/users/:id -> Hapus data pelanggan (Superadmin only)
router.delete(
  "/:id",
  verifyToken,
  authorizeRole("superadmin"),
  userController.deleteUser,
);

export default router;
