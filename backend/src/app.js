const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");

const app = express();

// ==========================================
// 1. GLOBAL MIDDLEWARES
// ==========================================
app.use(helmet());

const corsOrigin = process.env.CORS_ORIGIN || "http://localhost:3000";
app.use(
  cors({
    origin: corsOrigin.split(","),
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  }),
);
app.use(cookieParser());
app.use(express.json({ limit: "1mb" }));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: {
    success: false,
    message: "Terlalu banyak percobaan, silakan coba lagi setelah 15 menit.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: {
    success: false,
    message: "Terlalu banyak request, silakan coba lagi nanti.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

app.use("/api/auth", authLimiter);
app.use("/api/", generalLimiter);

// ==========================================
// 2. IMPORT ROUTES (HMVC MODULES)
// ==========================================
const authRoutes = require("./modules/auth/auth.routes");
const servicesRoutes = require("./modules/services/services.routes");
const bookingsRoutes = require("./modules/bookings/bookings.routes");
const bengkelsRoutes = require("./modules/bengkels/bengkels.routes");
const vehiclesRoutes = require("./modules/vehicles/vehicles.routes");
const usersRoutes = require("./modules/users/users.routes");
const adminBengkelRoutes = require("./modules/admin-bengkel/adminBengkel.routes");
const superadminBookingRoutes = require("./modules/superadmin-bookings/superadminBookings.routes");
const scheduleRoutes = require("./modules/schedules/schedules.routes");
const registerMitraRoutes = require("./modules/register-mitra/registerMitra.routes");
const profileRoutes = require("./modules/profile/profile.routes");

// ==========================================
// 3. GUNAKAN ROUTES
// ==========================================
app.use("/api/auth", authRoutes);
app.use("/api/services", servicesRoutes);
app.use("/api/bookings", bookingsRoutes);
app.use("/api/bengkels", bengkelsRoutes);
app.use("/api/vehicles", vehiclesRoutes);
app.use("/api/users", usersRoutes);
app.use("/api/admin-bengkel", adminBengkelRoutes);
app.use("/api/superadmin-bookings", superadminBookingRoutes);
app.use("/api/schedules", scheduleRoutes);
app.use("/api/register-mitra", registerMitraRoutes);
app.use("/api/profile", profileRoutes);

// Root Endpoint API
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Welcome to BengkelKu API!",
  });
});

// ==========================================
// 4. GLOBAL 404 HANDLER
// ==========================================
app.use((req, res, next) => {
  res.status(404).json({
    success: false,
    message: "Endpoint tidak ditemukan.",
  });
});

// ==========================================
// 5. GLOBAL ERROR HANDLER
// ==========================================
app.use((err, req, res, next) => {
  console.error("[Global Error]:", err.message || err);

  const isDev = process.env.NODE_ENV === "development";

  res.status(err.status || 500).json({
    success: false,
    message: isDev
      ? err.message || "Terjadi kesalahan internal pada server."
      : "Terjadi kesalahan internal pada server.",
    error: isDev ? err.stack : undefined,
  });
});

module.exports = app;
