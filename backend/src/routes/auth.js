const express = require("express");
const router = express.Router();

const authController = require("../controllers/authController");
const googleAuthController = require("../controllers/googleAuthController");

// Register
router.post(
  "/register",
  authController.register
);

// Login biasa
router.post(
  "/login",
  authController.login
);

// Login Google
router.post(
  "/google",
  googleAuthController.login
);

// Verify OTP
router.post(
  "/verify-otp",
  authController.verifyOtp
);

// Request reset password OTP
router.post(
  "/request-reset-otp",
  authController.requestPasswordResetOtp
);

// Reset password
router.post(
  "/reset-password",
  authController.resetPassword
);

module.exports = router;