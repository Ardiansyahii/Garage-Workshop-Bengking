-- ==========================================
-- BENGKELKU - COMPLETE SCHEMA FOR A NEW DATABASE
-- Jalankan di MySQL Workbench:
--   1. Buka MySQL Workbench
--   2. Koneksi ke server MySQL
--   3. File > Open SQL Script > pilih file ini
--   4. Klik Execute (petir)
-- Script ini membuat schema kosong tanpa akun/demo data. Jangan gunakan
-- sebagai upgrade untuk database existing; gunakan migration yang sesuai.
-- ==========================================

-- ==========================================
-- 0. DATABASE
-- ==========================================
CREATE DATABASE IF NOT EXISTS bengkel_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
USE bengkel_db;

-- ==========================================
-- 1. TABEL BENGKELS
-- ==========================================
CREATE TABLE bengkels (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  address TEXT NOT NULL,
  phone VARCHAR(20) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ==========================================
-- 2. TABEL USERS
-- ==========================================
CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  bengkel_id INT NULL,
  name VARCHAR(100) NOT NULL,
  whatsapp VARCHAR(20) NOT NULL,
  password VARCHAR(255) NOT NULL,
  role ENUM('superadmin', 'admin_bengkel', 'pelanggan') DEFAULT 'pelanggan',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uk_users_whatsapp UNIQUE (whatsapp),
  CONSTRAINT fk_users_bengkel FOREIGN KEY (bengkel_id) REFERENCES bengkels(id) ON DELETE SET NULL
);

-- ==========================================
-- 3. TABEL VEHICLES
-- ==========================================
CREATE TABLE vehicles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  vehicle_name VARCHAR(100) NOT NULL,
  license_plate VARCHAR(20) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_vehicles_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- ==========================================
-- 4. TABEL SERVICES
-- ==========================================
CREATE TABLE services (
  id INT AUTO_INCREMENT PRIMARY KEY,
  bengkel_id INT NOT NULL,
  service_name VARCHAR(100) NOT NULL,
  price VARCHAR(50) NOT NULL,
  description TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_services_bengkel FOREIGN KEY (bengkel_id) REFERENCES bengkels(id) ON DELETE CASCADE
);

-- ==========================================
-- 5. TABEL BOOKINGS
-- ==========================================
CREATE TABLE bookings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  bengkel_id INT NOT NULL,
  vehicle_id INT NOT NULL,
  service_id INT NOT NULL,
  service_price_snapshot VARCHAR(50) NULL,
  service_price_snapshot_source ENUM('booking', 'migration') NULL,
  booking_date DATE NOT NULL,
  booking_time TIME NOT NULL,
  booking_code VARCHAR(20) NOT NULL,
  status ENUM('Menunggu', 'Diproses', 'Selesai', 'Batal') DEFAULT 'Menunggu',
  cancellation_reason VARCHAR(500) NULL,
  latest_reschedule_reason VARCHAR(500) NULL,
  deleted_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_bookings_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_bookings_bengkel FOREIGN KEY (bengkel_id) REFERENCES bengkels(id) ON DELETE RESTRICT,
  CONSTRAINT fk_bookings_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE RESTRICT,
  CONSTRAINT fk_bookings_service FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE RESTRICT
);

-- ==========================================
-- 6. TABEL SCHEDULES
-- ==========================================
CREATE TABLE schedules (
  id INT AUTO_INCREMENT PRIMARY KEY,
  bengkel_id INT NOT NULL,
  day_name VARCHAR(20) NOT NULL,
  open_time TIME NOT NULL,
  close_time TIME NOT NULL,
  is_closed TINYINT(1) DEFAULT 0,
  slot_capacity INT NOT NULL DEFAULT 3,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uk_schedules_bengkel_day UNIQUE (bengkel_id, day_name),
  CONSTRAINT fk_schedules_bengkel FOREIGN KEY (bengkel_id) REFERENCES bengkels(id) ON DELETE CASCADE
);

-- ==========================================
-- 7. TABEL MITRA_REQUESTS
-- ==========================================
CREATE TABLE mitra_requests (
  id INT AUTO_INCREMENT PRIMARY KEY,
  owner_name VARCHAR(100) NOT NULL,
  whatsapp VARCHAR(20) NOT NULL,
  password VARCHAR(255) NOT NULL,
  bengkel_name VARCHAR(100) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  address TEXT NOT NULL,
  status ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ==========================================
-- 8. TABEL OTP_CODES
-- ==========================================
CREATE TABLE otp_codes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  target VARCHAR(20) NOT NULL,
  purpose ENUM('register', 'reset_password', 'profile_update') NOT NULL,
  code_hash VARCHAR(255) NOT NULL,
  payload_name VARCHAR(100) NULL,
  payload_password VARCHAR(255) NULL,
  user_id INT NULL,
  expires_at DATETIME NOT NULL,
  attempts INT NOT NULL DEFAULT 0,
  locked_until DATETIME NULL,
  consumed_at DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_otp_codes_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- ==========================================
-- 9. INDEXES (Percepat Query)
-- ==========================================
CREATE INDEX idx_users_whatsapp ON users(whatsapp);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_role_bengkel ON users(role, bengkel_id);
CREATE INDEX idx_vehicles_user_id ON vehicles(user_id);
CREATE INDEX idx_services_bengkel_id ON services(bengkel_id);
CREATE INDEX idx_schedules_bengkel_id ON schedules(bengkel_id);
CREATE INDEX idx_bookings_user_id ON bookings(user_id);
CREATE INDEX idx_bookings_bengkel_id ON bookings(bengkel_id);
CREATE INDEX idx_bookings_status ON bookings(status);
CREATE INDEX idx_bookings_date_time ON bookings(booking_date, booking_time);
CREATE INDEX idx_bookings_deleted_at ON bookings(deleted_at);
CREATE INDEX idx_bookings_slot ON bookings(bengkel_id, booking_date, booking_time, status);
CREATE INDEX idx_bookings_code ON bookings(booking_code);
CREATE INDEX idx_mitra_requests_status ON mitra_requests(status);
CREATE INDEX idx_mitra_requests_whatsapp_status ON mitra_requests(whatsapp, status);
CREATE INDEX idx_otp_codes_target_purpose ON otp_codes(target, purpose, consumed_at);

-- ==========================================
-- 9. VERIFIKASI
-- ==========================================
SHOW TABLES;
SELECT '=== Database bengkel_db berhasil dibuat! ===' as hasil;
