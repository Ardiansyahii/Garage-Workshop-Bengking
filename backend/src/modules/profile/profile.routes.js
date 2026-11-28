import express from "express";
const router = express.Router();
import * as profileController from "./profile.controller.js";
import {
  verifyToken,
  authorizeRole,
} from "../../shared/middlewares/auth.js";

// GET /api/profile -> Ambil profil berdasarkan role login (Admin/Bengkel atau User/Pelanggan)
router.get("/", verifyToken, profileController.getMyProfile);

// PUT /api/profile/user -> Update profil user / pelanggan
router.put(
  "/user",
  verifyToken,
  authorizeRole("pelanggan"),
  profileController.updateUserProfile,
);

// PUT /api/profile/admin -> Update profil si admin
router.put(
  "/admin",
  verifyToken,
  authorizeRole("admin_bengkel"),
  profileController.updateAdminProfile,
);

// PUT /api/profile/bengkel -> Update info bengkel
router.put(
  "/bengkel",
  verifyToken,
  authorizeRole("admin_bengkel"),
  profileController.updateBengkelInfo,
);

export default router;