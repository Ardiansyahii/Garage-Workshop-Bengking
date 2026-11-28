import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import rateLimit from "express-rate-limit";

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
    allowedHeaders: ["Content-Type", "Authorization", "X-Client-Platform"],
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
import authRoutes from "./modules/auth/auth.routes.js";
import servicesRoutes from "./modules/services/services.routes.js";
import bookingsRoutes from "./modules/bookings/bookings.routes.js";
import bengkelsRoutes from "./modules/bengkels/bengkels.routes.js";
import vehiclesRoutes from "./modules/vehicles/vehicles.routes.js";
import usersRoutes from "./modules/users/users.routes.js";
import adminBengkelRoutes from "./modules/admin-bengkel/adminBengkel.routes.js";
import superadminBookingRoutes from "./modules/superadmin-bookings/superadminBookings.routes.js";
import scheduleRoutes from "./modules/schedules/schedules.routes.js";
import registerMitraRoutes from "./modules/register-mitra/registerMitra.routes.js";
import profileRoutes from "./modules/profile/profile.routes.js";

// ==========================================
// 3. GUNAKAN ROUTES
// ==========================================
app.use("/api/auth", authRoutes);
app.use("/api/services", servicesRoutes);
app.use("/api/bookings", bookingsRoutes);
app.use("/api/booking", bookingsRoutes);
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

export default app;
