-- Arsipkan booking alih-alih menghapusnya, dan cegah cascade yang menghilangkan riwayat.
-- Aman diulang: kolom/index hanya dibuat bila belum ada; FK hanya diubah bila rule CASCADE.

SET @has_deleted_at := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'bookings'
    AND column_name = 'deleted_at'
);
SET @sql := IF(
  @has_deleted_at = 0,
  'ALTER TABLE bookings ADD COLUMN deleted_at TIMESTAMP NULL',
  'DO 0'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_deleted_index := (
  SELECT COUNT(*)
  FROM information_schema.statistics
  WHERE table_schema = DATABASE()
    AND table_name = 'bookings'
    AND index_name = 'idx_bookings_deleted_at'
);
SET @sql := IF(
  @has_deleted_index = 0,
  'CREATE INDEX idx_bookings_deleted_at ON bookings(deleted_at)',
  'DO 0'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- FK user
SET @fk_name := (
  SELECT k.CONSTRAINT_NAME
  FROM information_schema.KEY_COLUMN_USAGE k
  WHERE k.TABLE_SCHEMA = DATABASE()
    AND k.TABLE_NAME = 'bookings'
    AND k.COLUMN_NAME = 'user_id'
    AND k.REFERENCED_TABLE_NAME = 'users'
  LIMIT 1
);
SET @fk_rule := (
  SELECT r.DELETE_RULE
  FROM information_schema.REFERENTIAL_CONSTRAINTS r
  WHERE r.CONSTRAINT_SCHEMA = DATABASE()
    AND r.CONSTRAINT_NAME = @fk_name
  LIMIT 1
);
-- MySQL tidak mengizinkan DROP dan ADD dengan nama constraint yang sama
-- dalam satu ALTER TABLE, jadi kedua langkah dipisah.
SET @drop_sql := IF(
  @fk_name IS NOT NULL AND @fk_rule = 'CASCADE',
  CONCAT('ALTER TABLE bookings DROP FOREIGN KEY `', REPLACE(@fk_name, '`', '``'), '`'),
  'DO 0'
);
PREPARE stmt FROM @drop_sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @add_sql := IF(
  @fk_name IS NOT NULL AND @fk_rule = 'CASCADE',
  CONCAT(
    'ALTER TABLE bookings ADD CONSTRAINT `', REPLACE(@fk_name, '`', '``'),
    '` FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT'
  ),
  'DO 0'
);
PREPARE stmt FROM @add_sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- FK bengkel
SET @fk_name := (
  SELECT k.CONSTRAINT_NAME
  FROM information_schema.KEY_COLUMN_USAGE k
  WHERE k.TABLE_SCHEMA = DATABASE()
    AND k.TABLE_NAME = 'bookings'
    AND k.COLUMN_NAME = 'bengkel_id'
    AND k.REFERENCED_TABLE_NAME = 'bengkels'
  LIMIT 1
);
SET @fk_rule := (
  SELECT r.DELETE_RULE
  FROM information_schema.REFERENTIAL_CONSTRAINTS r
  WHERE r.CONSTRAINT_SCHEMA = DATABASE()
    AND r.CONSTRAINT_NAME = @fk_name
  LIMIT 1
);
SET @drop_sql := IF(
  @fk_name IS NOT NULL AND @fk_rule = 'CASCADE',
  CONCAT('ALTER TABLE bookings DROP FOREIGN KEY `', REPLACE(@fk_name, '`', '``'), '`'),
  'DO 0'
);
PREPARE stmt FROM @drop_sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @add_sql := IF(
  @fk_name IS NOT NULL AND @fk_rule = 'CASCADE',
  CONCAT(
    'ALTER TABLE bookings ADD CONSTRAINT `', REPLACE(@fk_name, '`', '``'),
    '` FOREIGN KEY (bengkel_id) REFERENCES bengkels(id) ON DELETE RESTRICT'
  ),
  'DO 0'
);
PREPARE stmt FROM @add_sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- FK vehicle
SET @fk_name := (
  SELECT k.CONSTRAINT_NAME
  FROM information_schema.KEY_COLUMN_USAGE k
  WHERE k.TABLE_SCHEMA = DATABASE()
    AND k.TABLE_NAME = 'bookings'
    AND k.COLUMN_NAME = 'vehicle_id'
    AND k.REFERENCED_TABLE_NAME = 'vehicles'
  LIMIT 1
);
SET @fk_rule := (
  SELECT r.DELETE_RULE
  FROM information_schema.REFERENTIAL_CONSTRAINTS r
  WHERE r.CONSTRAINT_SCHEMA = DATABASE()
    AND r.CONSTRAINT_NAME = @fk_name
  LIMIT 1
);
SET @drop_sql := IF(
  @fk_name IS NOT NULL AND @fk_rule = 'CASCADE',
  CONCAT('ALTER TABLE bookings DROP FOREIGN KEY `', REPLACE(@fk_name, '`', '``'), '`'),
  'DO 0'
);
PREPARE stmt FROM @drop_sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @add_sql := IF(
  @fk_name IS NOT NULL AND @fk_rule = 'CASCADE',
  CONCAT(
    'ALTER TABLE bookings ADD CONSTRAINT `', REPLACE(@fk_name, '`', '``'),
    '` FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE RESTRICT'
  ),
  'DO 0'
);
PREPARE stmt FROM @add_sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- FK service
SET @fk_name := (
  SELECT k.CONSTRAINT_NAME
  FROM information_schema.KEY_COLUMN_USAGE k
  WHERE k.TABLE_SCHEMA = DATABASE()
    AND k.TABLE_NAME = 'bookings'
    AND k.COLUMN_NAME = 'service_id'
    AND k.REFERENCED_TABLE_NAME = 'services'
  LIMIT 1
);
SET @fk_rule := (
  SELECT r.DELETE_RULE
  FROM information_schema.REFERENTIAL_CONSTRAINTS r
  WHERE r.CONSTRAINT_SCHEMA = DATABASE()
    AND r.CONSTRAINT_NAME = @fk_name
  LIMIT 1
);
SET @drop_sql := IF(
  @fk_name IS NOT NULL AND @fk_rule = 'CASCADE',
  CONCAT('ALTER TABLE bookings DROP FOREIGN KEY `', REPLACE(@fk_name, '`', '``'), '`'),
  'DO 0'
);
PREPARE stmt FROM @drop_sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @add_sql := IF(
  @fk_name IS NOT NULL AND @fk_rule = 'CASCADE',
  CONCAT(
    'ALTER TABLE bookings ADD CONSTRAINT `', REPLACE(@fk_name, '`', '``'),
    '` FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE RESTRICT'
  ),
  'DO 0'
);
PREPARE stmt FROM @add_sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
