-- Persistent OTP storage with TTL, attempt counter and lockout.
-- Replaces the in-memory Map so restarts and multiple backend instances share OTP state.

CREATE TABLE IF NOT EXISTS otp_codes (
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

SET @has_otp_index := (
  SELECT COUNT(*)
  FROM information_schema.statistics
  WHERE table_schema = DATABASE()
    AND table_name = 'otp_codes'
    AND index_name = 'idx_otp_codes_target_purpose'
);
SET @sql := IF(
  @has_otp_index = 0,
  'CREATE INDEX idx_otp_codes_target_purpose ON otp_codes(target, purpose, consumed_at)',
  'DO 0'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
